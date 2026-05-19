import { describe, expect, it } from "vitest";

import type { TrainingPlanWithDetails } from "@/lib/db/plan";

import { toPlanDto } from "./plan-dto";

function buildPlan(
  overrides: Partial<TrainingPlanWithDetails> = {},
): TrainingPlanWithDetails {
  const base: TrainingPlanWithDetails = {
    id: "plan_1",
    athleteId: "athlete_1",
    requestId: "550e8400-e29b-41d4-a716-446655440000",
    contractVersion: "1.1",
    status: "OPTIMAL",
    startDate: new Date("2026-05-19T00:00:00.000Z"),
    endDate: new Date("2026-05-25T00:00:00.000Z"),
    objectiveScore: 247,
    solverStatus: "OPTIMAL",
    solverMeta: { rawStatus: "OPTIMAL" },
    explanationFacts: [],
    planningRequestSnapshot: { secret: true },
    createdAt: new Date("2026-05-17T10:00:00.000Z"),
    updatedAt: new Date("2026-05-17T10:00:00.000Z"),
    workouts: [
      {
        id: "workout_late",
        planId: "plan_1",
        date: new Date("2026-05-21T00:00:00.000Z"),
        candidateId: "BIKE_EASY_60",
        sport: "BIKE",
        title: "Easy Bike",
        durationMinutes: 60,
        intensity: "EASY",
        purpose: "Aerobic bike",
        isKeyWorkout: false,
        isLongWorkout: false,
        tags: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "workout_early",
        planId: "plan_1",
        date: new Date("2026-05-19T00:00:00.000Z"),
        candidateId: "RUN_EASY_45",
        sport: "RUN",
        title: "Easy Run",
        durationMinutes: 45,
        intensity: "EASY",
        purpose: "Aerobic run",
        isKeyWorkout: false,
        isLongWorkout: false,
        tags: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    validationResults: [
      {
        id: "val_error",
        planId: "plan_1",
        severity: "ERROR",
        code: "SHOULD_NOT_APPEAR_ON_OPTIMAL",
        message: "error row",
        date: null,
        candidateId: null,
        details: null,
        createdAt: new Date(),
      },
      {
        id: "val_warning",
        planId: "plan_1",
        severity: "WARNING",
        code: "VOLUME_SOFT",
        message: "Volume slightly below target.",
        date: null,
        candidateId: null,
        details: null,
        createdAt: new Date(),
      },
      {
        id: "val_info",
        planId: "plan_1",
        severity: "INFO",
        code: "VOLUME_CLOSENESS",
        message: "info row",
        date: null,
        candidateId: null,
        details: null,
        createdAt: new Date(),
      },
    ],
  };

  return { ...base, ...overrides };
}

describe("toPlanDto", () => {
  it("maps workouts ordered by date ascending", () => {
    const dto = toPlanDto(buildPlan());

    expect(dto.schedule.map((entry) => entry.date)).toEqual([
      "2026-05-19",
      "2026-05-21",
    ]);
    expect(dto.schedule[0]?.candidateId).toBe("RUN_EASY_45");
  });

  it("maps ERROR validation rows to hardViolations", () => {
    const dto = toPlanDto(
      buildPlan({
        status: "INFEASIBLE",
        objectiveScore: 99,
        workouts: [],
        validationResults: [
          {
            id: "val_error",
            planId: "plan_1",
            severity: "ERROR",
            code: "NO_AVAILABLE_TRAINING_DAYS",
            message: "No available days can accept non-rest workouts.",
            date: null,
            candidateId: null,
            details: null,
            createdAt: new Date(),
          },
        ],
      }),
    );

    expect(dto.validation.hardViolations).toEqual([
      expect.objectContaining({
        code: "NO_AVAILABLE_TRAINING_DAYS",
        severity: "ERROR",
      }),
    ]);
    expect(dto.objectiveScore).toBeNull();
    expect(dto.validation.feasible).toBe(false);
  });

  it("maps WARNING validation rows to warnings and excludes INFO rows", () => {
    const dto = toPlanDto(buildPlan());

    expect(dto.validation.warnings).toEqual([
      expect.objectContaining({
        code: "VOLUME_SOFT",
        severity: "WARNING",
      }),
    ]);
    expect(dto.validation.hardViolations).toHaveLength(1);
    expect(
      dto.validation.warnings.some((warning) => warning.code === "VOLUME_CLOSENESS"),
    ).toBe(false);
  });

  it("does not expose solverMeta or planningRequestSnapshot", () => {
    const dto = toPlanDto(buildPlan());

    expect(dto).not.toHaveProperty("solverMeta");
    expect(dto).not.toHaveProperty("planningRequestSnapshot");
    expect(JSON.stringify(dto)).not.toContain("secret");
  });
});
