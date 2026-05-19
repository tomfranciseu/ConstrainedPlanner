import "server-only";

import type { PlanStatus, Prisma, ValidationSeverity } from "@prisma/client";

import type {
  PlanningRequest,
  PlanningResponse,
  ValidationSeverity as ContractValidationSeverity,
} from "@/lib/contracts/planning";
import type { TrainingPlanWithDetails } from "@/lib/db/plan";
import { prisma } from "@/lib/prisma";

import { getCandidateById } from "./candidate-library";
import { horizonEndDate, parseIsoDate } from "./dates";

export class PlanPersistenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanPersistenceError";
  }
}

export type PersistPlanningResponseParams = {
  athleteId: string;
  request: PlanningRequest;
  response: PlanningResponse;
  storeRequestSnapshot?: boolean;
  seasonPlanId?: string;
  seasonPhaseId?: string;
  weekStartDate?: string;
};

function mapContractSeverity(severity: ContractValidationSeverity): ValidationSeverity {
  return severity as ValidationSeverity;
}

function objectiveScoreForDb(score: number | null): number | null {
  if (score === null) {
    return null;
  }
  return Math.round(score);
}

export async function persistPlanningResponse(
  params: PersistPlanningResponseParams,
): Promise<TrainingPlanWithDetails> {
  const {
    athleteId,
    request,
    response,
    storeRequestSnapshot = true,
    seasonPlanId,
    seasonPhaseId,
    weekStartDate,
  } = params;

  if (response.requestId !== request.requestId) {
    throw new PlanPersistenceError("Planning response requestId does not match the request.");
  }

  const startDate = parseIsoDate(request.horizon.startDate);
  const endDate = parseIsoDate(horizonEndDate(request.horizon.startDate, request.horizon.days));
  const status = response.status as PlanStatus;

  const validationRows: Prisma.PlanValidationResultCreateWithoutPlanInput[] = [
    ...response.validation.hardViolations.map((issue) => ({
      severity: mapContractSeverity(issue.severity),
      code: issue.code,
      message: issue.message,
      date: issue.dates?.[0] ? parseIsoDate(issue.dates[0]) : undefined,
      candidateId: issue.candidateId,
      details: (issue.values ?? undefined) as Prisma.InputJsonValue | undefined,
    })),
    ...response.validation.warnings.map((issue) => ({
      severity: mapContractSeverity(issue.severity),
      code: issue.code,
      message: issue.message,
      date: issue.dates?.[0] ? parseIsoDate(issue.dates[0]) : undefined,
      candidateId: issue.candidateId,
      details: (issue.values ?? undefined) as Prisma.InputJsonValue | undefined,
    })),
    ...response.validation.softScores.map((score) => ({
      severity: "INFO" as const,
      code: score.code,
      message: `Soft score penalty ${score.penalty} (weight ${score.weight}).`,
      details: {
        weight: score.weight,
        penalty: score.penalty,
        contribution: score.contribution,
      } as Prisma.InputJsonValue,
    })),
  ];

  const workoutRows: Prisma.PlannedWorkoutCreateWithoutPlanInput[] = response.schedule.map(
    (entry) => {
      const libraryCandidate = getCandidateById(entry.candidateId);
      return {
        date: parseIsoDate(entry.date),
        candidateId: entry.candidateId,
        sport: entry.sport,
        title: entry.title,
        durationMinutes: entry.durationMinutes,
        intensity: entry.intensity,
        purpose: entry.purpose,
        isKeyWorkout: entry.isKeyWorkout,
        isLongWorkout: libraryCandidate?.isLongWorkout ?? false,
        tags: libraryCandidate?.tags ?? [],
      };
    },
  );

  const planId = await prisma.$transaction(async (tx) => {
    const plan = await tx.trainingPlan.create({
      data: {
        athleteId,
        requestId: request.requestId,
        contractVersion: request.version,
        status,
        startDate,
        endDate,
        seasonPlanId,
        seasonPhaseId,
        weekStartDate: weekStartDate ? parseIsoDate(weekStartDate) : undefined,
        objectiveScore: objectiveScoreForDb(response.objectiveScore),
        solverStatus: response.solverMeta.rawStatus,
        solverMeta: response.solverMeta,
        explanationFacts: response.explanationFacts as Prisma.InputJsonValue,
        planningRequestSnapshot: storeRequestSnapshot
          ? (request as Prisma.InputJsonValue)
          : undefined,
        workouts: {
          create: workoutRows,
        },
        validationResults: {
          create: validationRows,
        },
      },
      select: { id: true },
    });

    return plan.id;
  });

  const stored = await prisma.trainingPlan.findUniqueOrThrow({
    where: { id: planId },
    include: {
      workouts: { orderBy: { date: "asc" } },
      validationResults: { orderBy: { createdAt: "asc" } },
    },
  });

  return stored;
}
