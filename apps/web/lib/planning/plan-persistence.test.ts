import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlanningRequestSchema, PlanningResponseSchema } from "@/lib/contracts/planning";
import { persistPlanningResponse } from "@/lib/planning/plan-persistence";
import { MVP_CANDIDATE_LIBRARY } from "@/lib/planning/candidate-library";

const FIXTURES_DIR = path.resolve(
  __dirname,
  "../../../../packages/contracts/fixtures",
);

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
    trainingPlan: {
      findUniqueOrThrow: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";

function loadFixture(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path.join(FIXTURES_DIR, name), "utf8")) as Record<
    string,
    unknown
  >;
}

describe("persistPlanningResponse", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates TrainingPlan and PlannedWorkout rows for feasible response", async () => {
    const request = PlanningRequestSchema.parse({
      ...loadFixture("planning-request.valid.json"),
      candidates: MVP_CANDIDATE_LIBRARY,
    });
    const response = PlanningResponseSchema.parse({
      ...loadFixture("planning-response.optimal.json"),
      requestId: request.requestId,
    });

    const createdPlanId = "plan_created_1";
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      const tx = {
        trainingPlan: {
          create: vi.fn().mockResolvedValue({ id: createdPlanId }),
        },
      };
      return callback(tx as never);
    });

    vi.mocked(prisma.trainingPlan.findUniqueOrThrow).mockResolvedValue({
      id: createdPlanId,
      athleteId: "athlete_01",
      requestId: request.requestId,
      contractVersion: "1.1",
      status: "OPTIMAL",
      startDate: new Date("2026-05-19T00:00:00.000Z"),
      endDate: new Date("2026-05-25T00:00:00.000Z"),
      objectiveScore: 247,
      solverStatus: "OPTIMAL",
      solverMeta: response.solverMeta,
      explanationFacts: response.explanationFacts,
      planningRequestSnapshot: request,
      createdAt: new Date(),
      updatedAt: new Date(),
      workouts: [
        {
          id: "workout_1",
          planId: createdPlanId,
          date: new Date("2026-05-19T00:00:00.000Z"),
          candidateId: "RUN_EASY_45",
          sport: "RUN",
          title: "Easy Run",
          durationMinutes: 45,
          intensity: "EASY",
          purpose: "Aerobic maintenance",
          isKeyWorkout: false,
          isLongWorkout: false,
          tags: ["aerobic"],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      validationResults: [],
    } as never);

    const stored = await persistPlanningResponse({
      athleteId: "athlete_01",
      request,
      response,
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(stored.workouts).toHaveLength(1);
    expect(stored.status).toBe("OPTIMAL");
  });

  it("creates TrainingPlan with empty schedule for INFEASIBLE", async () => {
    const request = PlanningRequestSchema.parse({
      ...loadFixture("planning-request.valid.json"),
      candidates: MVP_CANDIDATE_LIBRARY,
    });
    const response = PlanningResponseSchema.parse({
      ...loadFixture("planning-response.infeasible.json"),
      requestId: request.requestId,
    });

    let capturedWorkouts: unknown[] | undefined;
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      const tx = {
        trainingPlan: {
          create: vi.fn().mockImplementation(async ({ data }) => {
            capturedWorkouts = data.workouts?.create;
            return { id: "plan_infeasible" };
          }),
        },
      };
      return callback(tx as never);
    });

    vi.mocked(prisma.trainingPlan.findUniqueOrThrow).mockResolvedValue({
      id: "plan_infeasible",
      athleteId: "athlete_01",
      requestId: request.requestId,
      contractVersion: "1.1",
      status: "INFEASIBLE",
      startDate: new Date("2026-05-19T00:00:00.000Z"),
      endDate: new Date("2026-05-25T00:00:00.000Z"),
      objectiveScore: null,
      solverStatus: "INFEASIBLE",
      solverMeta: response.solverMeta,
      explanationFacts: response.explanationFacts,
      planningRequestSnapshot: request,
      createdAt: new Date(),
      updatedAt: new Date(),
      workouts: [],
      validationResults: [
        {
          id: "val_1",
          planId: "plan_infeasible",
          severity: "ERROR",
          code: "NO_AVAILABLE_TRAINING_DAYS",
          message: "No available days can accept non-rest workouts.",
          date: null,
          candidateId: null,
          details: null,
          createdAt: new Date(),
        },
      ],
    } as never);

    const stored = await persistPlanningResponse({
      athleteId: "athlete_01",
      request,
      response,
    });

    expect(capturedWorkouts).toEqual([]);
    expect(stored.workouts).toHaveLength(0);
    expect(stored.status).toBe("INFEASIBLE");
  });
});
