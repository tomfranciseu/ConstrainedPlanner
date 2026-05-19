import type { PlanStatus, ValidationSeverity } from "@prisma/client";

import type { TrainingPlanWithDetails } from "@/lib/db/plan";

import { formatIsoDate } from "./dates";

export type PlanValidationIssueDto = {
  code: string;
  message: string;
  severity?: "INFO" | "WARNING" | "ERROR";
  date?: string;
  candidateId?: string;
};

export type PlanScheduleEntryDto = {
  id: string;
  date: string;
  candidateId: string;
  sport: string;
  title: string;
  durationMinutes: number;
  intensity: string;
  purpose: string;
  isKeyWorkout: boolean;
};

export type PlanDto = {
  planId: string;
  status: PlanStatus;
  startDate: string;
  endDate: string;
  objectiveScore: number | null;
  schedule: PlanScheduleEntryDto[];
  validation: {
    feasible: boolean;
    hardViolations: PlanValidationIssueDto[];
    warnings: PlanValidationIssueDto[];
  };
  explanationFacts: unknown[];
};

function mapSeverity(severity: ValidationSeverity): "INFO" | "WARNING" | "ERROR" {
  return severity;
}

function mapValidationIssue(
  row: TrainingPlanWithDetails["validationResults"][number],
): PlanValidationIssueDto {
  return {
    code: row.code,
    message: row.message,
    severity: mapSeverity(row.severity),
    ...(row.date ? { date: formatIsoDate(row.date) } : {}),
    ...(row.candidateId ? { candidateId: row.candidateId } : {}),
  };
}

function objectiveScoreForDto(
  status: PlanStatus,
  score: number | null,
): number | null {
  if (status === "INFEASIBLE" || status === "ERROR") {
    return null;
  }
  return score;
}

export function toPlanDto(plan: TrainingPlanWithDetails): PlanDto {
  const hardViolations = plan.validationResults
    .filter((row) => row.severity === "ERROR")
    .map(mapValidationIssue);
  const warnings = plan.validationResults
    .filter((row) => row.severity === "WARNING")
    .map(mapValidationIssue);

  const feasible =
    plan.status === "OPTIMAL" || plan.status === "FEASIBLE";

  const workouts = [...plan.workouts].sort(
    (left, right) => left.date.getTime() - right.date.getTime(),
  );

  return {
    planId: plan.id,
    status: plan.status,
    startDate: formatIsoDate(plan.startDate),
    endDate: formatIsoDate(plan.endDate),
    objectiveScore: objectiveScoreForDto(plan.status, plan.objectiveScore),
    schedule: workouts.map((workout) => ({
      id: workout.id,
      date: formatIsoDate(workout.date),
      candidateId: workout.candidateId,
      sport: workout.sport,
      title: workout.title,
      durationMinutes: workout.durationMinutes,
      intensity: workout.intensity,
      purpose: workout.purpose,
      isKeyWorkout: workout.isKeyWorkout,
    })),
    validation: {
      feasible,
      hardViolations,
      warnings,
    },
    explanationFacts: Array.isArray(plan.explanationFacts)
      ? plan.explanationFacts
      : [],
  };
}
