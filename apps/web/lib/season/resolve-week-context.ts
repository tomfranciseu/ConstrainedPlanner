import type {
  SeasonPhase,
  SeasonPlan,
  SeasonRace,
  SupplementSchedule,
  AthleteConstraints,
} from "@prisma/client";

import type { PhaseConstraintOverrides, SupplementScheduleInput } from "@/lib/contracts/season-plan";
import type { PlanningRequest, WorkoutCandidate } from "@/lib/contracts/planning";
import { formatIsoDate, isIsoDateInRange } from "@/lib/planning/dates";

import {
  buildSeasonContext,
  deriveWeeklyConstraints,
} from "./derive-weekly-constraints";
import { selectCandidatesForPlanType } from "./select-candidates";

export type SeasonPlanWithRelations = SeasonPlan & {
  phases: SeasonPhase[];
  races: SeasonRace[];
  supplements: SupplementSchedule[];
};

function asWeekdayJson(value: unknown): SupplementScheduleInput["weekdays"] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is SupplementScheduleInput["weekdays"][number] => {
    return typeof item === "string";
  });
}

function mapSupplements(rows: SupplementSchedule[]): SupplementScheduleInput[] {
  return rows.map((row) => ({
    id: row.id,
    phaseId: row.phaseId,
    supplementKind: row.supplementKind,
    weekdays: asWeekdayJson(row.weekdays),
    minSessionsPerWeek: row.minSessionsPerWeek,
    maxSessionsPerWeek: row.maxSessionsPerWeek,
  }));
}

function mapRaces(rows: SeasonRace[]) {
  return rows.map((row) => ({
    name: row.name,
    date: formatIsoDate(row.date),
    priority: row.priority,
  }));
}

export function resolvePhaseForDate(
  phases: SeasonPhase[],
  horizonStartDate: string,
): SeasonPhase {
  const match = phases.find((phase) =>
    isIsoDateInRange(
      horizonStartDate,
      formatIsoDate(phase.startDate),
      formatIsoDate(phase.endDate),
    ),
  );

  if (!match) {
    throw new Error(`No season phase covers horizon start ${horizonStartDate}.`);
  }

  return match;
}

export type ResolvedWeekContext = {
  phase: SeasonPhase;
  constraints: PlanningRequest["constraints"];
  candidates: WorkoutCandidate[];
  seasonContext: PlanningRequest["context"]["season"];
  objectiveWeights: PlanningRequest["objectiveWeights"];
};

export function resolveWeekContext(params: {
  season: SeasonPlanWithRelations;
  athleteConstraints: AthleteConstraints;
  horizonStartDate: string;
}): ResolvedWeekContext {
  const { season, athleteConstraints, horizonStartDate } = params;
  const phase = resolvePhaseForDate(season.phases, horizonStartDate);
  const phaseOverrides = (phase.constraintOverrides ?? {}) as PhaseConstraintOverrides;
  const supplements = mapSupplements(season.supplements);
  const races = mapRaces(season.races);

  const { constraints, forbiddenCandidateIds } = deriveWeeklyConstraints({
    athleteConstraints,
    planType: season.planType,
    horizonStartDate,
    phaseOverrides,
    volumeMultiplier: phase.volumeMultiplier,
    races,
    supplements,
    phaseId: phase.id,
  });

  const candidates = selectCandidatesForPlanType(season.planType, forbiddenCandidateIds);

  const seasonContext = buildSeasonContext(
    season.id,
    { id: phase.id, name: phase.name },
    horizonStartDate,
    formatIsoDate(phase.startDate),
    races,
  );

  const objectiveWeights =
    phaseOverrides.objectiveWeights !== undefined
      ? (phaseOverrides.objectiveWeights as PlanningRequest["objectiveWeights"])
      : undefined;

  return {
    phase,
    constraints,
    candidates,
    seasonContext,
    objectiveWeights,
  };
}
