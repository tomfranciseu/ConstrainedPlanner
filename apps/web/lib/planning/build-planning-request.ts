import type {
  Athlete,
  AthleteConstraints,
  DailyWellness,
  Intensity as PrismaIntensity,
  Sport as PrismaSport,
  TrainingActivity,
} from "@prisma/client";
import { randomUUID } from "node:crypto";

import {
  CONTRACT_VERSION,
  PlanningRequestSchema,
  type Intensity,
  type PlanningRequest,
  type Sport,
  type Weekday,
  type WorkoutCandidate,
} from "@/lib/contracts/planning";

import { addDaysToIsoDate, formatIsoDate, isIsoDateInRange } from "./dates";

export type BuildPlanningRequestParams = {
  athlete: Athlete;
  constraints: AthleteConstraints;
  activities: TrainingActivity[];
  wellness: DailyWellness[];
  horizonStartDate: string;
  candidates: WorkoutCandidate[];
  /** When set (season path), replaces mapped athlete constraints. */
  planningConstraints?: PlanningRequest["constraints"];
  seasonContext?: PlanningRequest["context"]["season"];
  objectiveWeightsOverride?: PlanningRequest["objectiveWeights"];
};

const DEFAULT_MAX_MINUTES_PER_DAY = 120;
const DEFAULT_SESSION_CAP = 7;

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

function mapSport(sport: PrismaSport): Sport {
  return sport as Sport;
}

function mapIntensity(intensity: PrismaIntensity | null): Intensity {
  if (!intensity) {
    return "EASY";
  }
  return intensity as Intensity;
}

function activityLocalIsoDate(activity: TrainingActivity): string {
  return formatIsoDate(activity.localDate);
}

export function computeRecentLoad(
  activities: TrainingActivity[],
  horizonStartDate: string,
): PlanningRequest["context"]["recentLoad"] {
  const windowStart = addDaysToIsoDate(horizonStartDate, -7);
  const windowEnd = addDaysToIsoDate(horizonStartDate, -1);

  let runMinutes7d = 0;
  let bikeMinutes7d = 0;
  let swimMinutes7d = 0;

  for (const activity of activities) {
    const localDate = activityLocalIsoDate(activity);
    if (!isIsoDateInRange(localDate, windowStart, windowEnd)) {
      continue;
    }

    switch (activity.sport) {
      case "RUN":
        runMinutes7d += activity.durationMinutes;
        break;
      case "BIKE":
        bikeMinutes7d += activity.durationMinutes;
        break;
      case "SWIM":
        swimMinutes7d += activity.durationMinutes;
        break;
      default:
        break;
    }
  }

  const totalMinutes7d = runMinutes7d + bikeMinutes7d + swimMinutes7d;

  return {
    runMinutes7d,
    bikeMinutes7d,
    swimMinutes7d,
    totalMinutes7d,
  };
}

function buildRecentTraining(
  activities: TrainingActivity[],
): PlanningRequest["context"]["recentTraining"] {
  return activities.map((activity) => ({
    sport: mapSport(activity.sport),
    date: activityLocalIsoDate(activity),
    durationMinutes: activity.durationMinutes,
    intensity: mapIntensity(activity.intensity),
    trainingLoad: Math.max(0, Math.round(activity.trainingLoad ?? 0)),
  }));
}

function buildWellness(
  wellnessRows: DailyWellness[],
): PlanningRequest["context"]["wellness"] {
  return wellnessRows
    .filter(
      (row) =>
        row.fatigueScore !== null &&
        row.fatigueScore !== undefined &&
        row.sorenessScore !== null &&
        row.sorenessScore !== undefined,
    )
    .map((row) => ({
      date: formatIsoDate(row.date),
      fatigueScore: row.fatigueScore as number,
      sorenessScore: row.sorenessScore as number,
      sleepHours: row.sleepHours ?? 0,
      hrv: row.hrv,
    }));
}

function buildObjectiveWeights(
  constraints: AthleteConstraints,
): PlanningRequest["objectiveWeights"] | undefined {
  if (!constraints.objectiveWeights || typeof constraints.objectiveWeights !== "object") {
    return undefined;
  }

  const raw = constraints.objectiveWeights as Record<string, unknown>;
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

export function buildPlanningRequest(
  params: BuildPlanningRequestParams,
): PlanningRequest {
  const {
    athlete,
    constraints,
    activities,
    wellness,
    horizonStartDate,
    candidates,
    planningConstraints,
    seasonContext,
    objectiveWeightsOverride,
  } = params;

  const request: PlanningRequest = {
    version: CONTRACT_VERSION,
    requestId: randomUUID(),
    athlete: {
      id: athlete.id,
      timezone: athlete.timezone,
    },
    horizon: {
      startDate: horizonStartDate,
      days: 7,
    },
    constraints:
      planningConstraints ??
      ({
        availableDays: asWeekdayArray(constraints.availableDays),
        unavailableDates: asStringArray(constraints.unavailableDates),
        restDates: asStringArray(constraints.restDates),
        swimDays: asWeekdayArray(constraints.swimDays),
        targetWeeklyMinutes: constraints.targetWeeklyMinutes,
        minWeeklyMinutes: constraints.minWeeklyMinutes ?? 0,
        maxWeeklyMinutes: constraints.maxWeeklyMinutes,
        enforceMinimumVolume: constraints.enforceMinimumVolume,
        defaultMaxMinutesPerDay:
          constraints.defaultMaxMinutesPerDay ?? DEFAULT_MAX_MINUTES_PER_DAY,
        maxMinutesPerDate: {},
        maxHardSessions: constraints.maxHardSessions,
        maxRunSessions: constraints.maxRunSessions ?? DEFAULT_SESSION_CAP,
        maxBikeSessions: constraints.maxBikeSessions ?? DEFAULT_SESSION_CAP,
        maxSwimSessions: constraints.maxSwimSessions ?? DEFAULT_SESSION_CAP,
        preferredLongBikeDay: constraints.preferredLongBikeDay
          ? (constraints.preferredLongBikeDay as Weekday)
          : undefined,
        preferredLongRunDay: constraints.preferredLongRunDay
          ? (constraints.preferredLongRunDay as Weekday)
          : undefined,
        forbiddenCandidateIds: asStringArray(constraints.forbiddenCandidateIds),
        maxStrengthSessions: 2,
        strengthDays: [],
        requiredStrengthSessionsMin: 0,
      } satisfies PlanningRequest["constraints"]),
    candidates,
    context: {
      recentTraining: buildRecentTraining(activities),
      recentLoad: computeRecentLoad(activities, horizonStartDate),
      wellness: buildWellness(wellness),
      season: seasonContext,
    },
    objectiveWeights: objectiveWeightsOverride ?? buildObjectiveWeights(constraints),
  };

  return PlanningRequestSchema.parse(request);
}
