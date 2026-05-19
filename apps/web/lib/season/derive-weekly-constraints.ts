import type { AthleteConstraints } from "@prisma/client";

import type {
  PhaseConstraintOverrides,
  SeasonPlanType,
  SupplementScheduleInput,
} from "@/lib/contracts/season-plan";
import type { Weekday } from "@/lib/contracts/planning";
import type { PlanningRequest } from "@/lib/contracts/planning";

import { applyRaceModifiers, type SeasonRaceLike } from "./race-modifiers";
import { sportCapsForPlanType } from "./select-candidates";

const DEFAULT_MAX_MINUTES_PER_DAY = 120;
const DEFAULT_SESSION_CAP = 7;
const DEFAULT_MAX_STRENGTH = 2;

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === "string");
}

function asWeekdayArray(value: unknown): Weekday[] {
  const weekdays: Weekday[] = [
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
    "SUNDAY",
  ];
  const allowed = new Set<string>(weekdays);
  return asStringArray(value).filter((item): item is Weekday => allowed.has(item));
}

function mergeObjectiveWeights(
  base: AthleteConstraints,
  overrides: PhaseConstraintOverrides,
): PlanningRequest["objectiveWeights"] | undefined {
  const raw =
    overrides.objectiveWeights ??
    (typeof base.objectiveWeights === "object" ? (base.objectiveWeights as Record<string, unknown>) : null);

  if (!raw || typeof raw !== "object") {
    return undefined;
  }

  const weights: NonNullable<PlanningRequest["objectiveWeights"]> = {};
  for (const key of [
    "volumeCloseness",
    "sportDistribution",
    "preferredLongWorkoutDays",
    "loadSmoothing",
    "fatigueAvoidance",
    "variety",
  ] as const) {
    const value = raw[key];
    if (typeof value === "number") {
      weights[key] = value;
    }
  }

  return Object.keys(weights).length > 0 ? weights : undefined;
}

function applyVolumeMultiplier(
  minutes: number,
  multiplier: number,
): number {
  return Math.max(0, Math.round(minutes * multiplier));
}

function supplementsForWeek(
  supplements: SupplementScheduleInput[],
  phaseId: string | null,
): SupplementScheduleInput[] {
  return supplements.filter((schedule) => schedule.phaseId === null || schedule.phaseId === phaseId);
}

function deriveSupplementConstraints(
  supplements: SupplementScheduleInput[],
): Pick<
  PlanningRequest["constraints"],
  "strengthDays" | "requiredStrengthSessionsMin" | "maxStrengthSessions"
> {
  const strengthDays = new Set<Weekday>();
  let minSessions = 0;
  let maxSessions = DEFAULT_MAX_STRENGTH;

  for (const schedule of supplements) {
    for (const day of schedule.weekdays) {
      strengthDays.add(day);
    }
    minSessions += schedule.minSessionsPerWeek;
    maxSessions = Math.max(maxSessions, schedule.maxSessionsPerWeek);
  }

  return {
    strengthDays: [...strengthDays],
    requiredStrengthSessionsMin: minSessions,
    maxStrengthSessions: maxSessions,
  };
}

export type DeriveWeeklyConstraintsParams = {
  athleteConstraints: AthleteConstraints;
  planType: SeasonPlanType;
  horizonStartDate: string;
  phaseOverrides: PhaseConstraintOverrides;
  volumeMultiplier: number;
  races: SeasonRaceLike[];
  supplements: SupplementScheduleInput[];
  phaseId: string | null;
};

export function deriveWeeklyConstraints(
  params: DeriveWeeklyConstraintsParams,
): {
  constraints: PlanningRequest["constraints"];
  forbiddenCandidateIds: string[];
} {
  const {
    athleteConstraints,
    planType,
    horizonStartDate,
    phaseOverrides,
    volumeMultiplier,
    races,
    supplements,
    phaseId,
  } = params;

  const phaseScaled: PhaseConstraintOverrides = {
    ...phaseOverrides,
    targetWeeklyMinutes:
      phaseOverrides.targetWeeklyMinutes ??
      applyVolumeMultiplier(athleteConstraints.targetWeeklyMinutes, volumeMultiplier),
    minWeeklyMinutes:
      phaseOverrides.minWeeklyMinutes ??
      applyVolumeMultiplier(athleteConstraints.minWeeklyMinutes ?? 0, volumeMultiplier),
    maxWeeklyMinutes:
      phaseOverrides.maxWeeklyMinutes ??
      applyVolumeMultiplier(athleteConstraints.maxWeeklyMinutes, volumeMultiplier),
  };

  const { overrides: raceOverrides, extraForbiddenIds } = applyRaceModifiers(
    horizonStartDate,
    races,
    phaseScaled,
  );

  const baseForbidden = new Set([
    ...asStringArray(athleteConstraints.forbiddenCandidateIds),
    ...(raceOverrides.forbiddenCandidateIds ?? []),
    ...extraForbiddenIds,
  ]);

  const sportCaps = sportCapsForPlanType(planType, {
    maxRunSessions: raceOverrides.maxRunSessions ?? athleteConstraints.maxRunSessions ?? DEFAULT_SESSION_CAP,
    maxBikeSessions: raceOverrides.maxBikeSessions ?? athleteConstraints.maxBikeSessions ?? DEFAULT_SESSION_CAP,
    maxSwimSessions: raceOverrides.maxSwimSessions ?? athleteConstraints.maxSwimSessions ?? DEFAULT_SESSION_CAP,
  });

  const supplementRules = deriveSupplementConstraints(
    supplementsForWeek(supplements, phaseId),
  );

  const maxMinutesPerDate = {
    ...((raceOverrides.maxMinutesPerDate as Record<string, number> | undefined) ?? {}),
  };

  return {
    constraints: {
      availableDays: asWeekdayArray(athleteConstraints.availableDays),
      unavailableDates: asStringArray(athleteConstraints.unavailableDates),
      restDates: asStringArray(athleteConstraints.restDates),
      swimDays: raceOverrides.swimDays ?? asWeekdayArray(athleteConstraints.swimDays),
      targetWeeklyMinutes: raceOverrides.targetWeeklyMinutes ?? phaseScaled.targetWeeklyMinutes!,
      minWeeklyMinutes: raceOverrides.minWeeklyMinutes ?? phaseScaled.minWeeklyMinutes!,
      maxWeeklyMinutes: raceOverrides.maxWeeklyMinutes ?? phaseScaled.maxWeeklyMinutes!,
      enforceMinimumVolume:
        raceOverrides.enforceMinimumVolume ?? athleteConstraints.enforceMinimumVolume,
      defaultMaxMinutesPerDay:
        raceOverrides.defaultMaxMinutesPerDay ??
        athleteConstraints.defaultMaxMinutesPerDay ??
        DEFAULT_MAX_MINUTES_PER_DAY,
      maxMinutesPerDate,
      maxHardSessions: raceOverrides.maxHardSessions ?? athleteConstraints.maxHardSessions,
      maxRunSessions: sportCaps.maxRunSessions,
      maxBikeSessions: sportCaps.maxBikeSessions,
      maxSwimSessions: sportCaps.maxSwimSessions,
      preferredLongBikeDay: (raceOverrides.preferredLongBikeDay ??
        athleteConstraints.preferredLongBikeDay ??
        undefined) as PlanningRequest["constraints"]["preferredLongBikeDay"],
      preferredLongRunDay: (raceOverrides.preferredLongRunDay ??
        athleteConstraints.preferredLongRunDay ??
        undefined) as PlanningRequest["constraints"]["preferredLongRunDay"],
      forbiddenCandidateIds: [...baseForbidden],
      maxStrengthSessions:
        raceOverrides.maxStrengthSessions ?? supplementRules.maxStrengthSessions,
      strengthDays: raceOverrides.strengthDays ?? supplementRules.strengthDays,
      requiredStrengthSessionsMin:
        raceOverrides.requiredStrengthSessionsMin ?? supplementRules.requiredStrengthSessionsMin,
    },
    forbiddenCandidateIds: [...baseForbidden],
  };
}

export function buildSeasonContext(
  seasonPlanId: string,
  phase: { id: string; name: string },
  horizonStartDate: string,
  phaseStartDate: string,
  races: SeasonRaceLike[],
): PlanningRequest["context"]["season"] {
  const weekIndexInPhase = Math.floor(
    (new Date(`${horizonStartDate}T00:00:00.000Z`).getTime() -
      new Date(`${phaseStartDate}T00:00:00.000Z`).getTime()) /
      (7 * 24 * 60 * 60 * 1000),
  );

  const nearest = races
    .map((race) => ({
      name: race.name,
      date: race.date,
      priority: race.priority,
      daysUntil: Math.round(
        (new Date(`${race.date}T00:00:00.000Z`).getTime() -
          new Date(`${horizonStartDate}T00:00:00.000Z`).getTime()) /
          (24 * 60 * 60 * 1000),
      ),
    }))
    .filter((race) => race.daysUntil >= 0)
    .sort((a, b) => a.daysUntil - b.daysUntil)[0];

  return {
    seasonPlanId,
    phaseId: phase.id,
    phaseName: phase.name,
    weekIndexInPhase: Math.max(0, weekIndexInPhase),
    nearestRace: nearest,
  };
}
