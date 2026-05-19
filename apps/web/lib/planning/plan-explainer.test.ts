import { describe, expect, it } from "vitest";

import type { PlanDto } from "./plan-dto";
import { explainStoredPlan } from "./plan-explainer";

function feasiblePlan(overrides: Partial<PlanDto> = {}): PlanDto {
  return {
    planId: "plan_1",
    status: "OPTIMAL",
    startDate: "2026-05-19",
    endDate: "2026-05-25",
    objectiveScore: 247,
    schedule: [
      {
        id: "w1",
        date: "2026-05-19",
        candidateId: "RUN_EASY_45",
        sport: "RUN",
        title: "Easy Run",
        durationMinutes: 45,
        intensity: "EASY",
        purpose: "Aerobic run",
        isKeyWorkout: false,
      },
      {
        id: "w2",
        date: "2026-05-20",
        candidateId: "REST",
        sport: "REST",
        title: "Rest Day",
        durationMinutes: 0,
        intensity: "REST",
        purpose: "Recovery",
        isKeyWorkout: false,
      },
      {
        id: "w3",
        date: "2026-05-21",
        candidateId: "BIKE_LONG_120",
        sport: "BIKE",
        title: "Long Bike",
        durationMinutes: 120,
        intensity: "MODERATE",
        purpose: "Long ride",
        isKeyWorkout: true,
      },
    ],
    validation: {
      feasible: true,
      hardViolations: [],
      warnings: [],
    },
    explanationFacts: [
      {
        code: "PREFERRED_LONG_BIKE_DAY_USED",
        severity: "INFO",
        message: "Long bike placed on preferred day.",
      },
    ],
    ...overrides,
  };
}

describe("explainStoredPlan", () => {
  it("for feasible plan mentions feasible status, key workouts, and rest days", () => {
    const message = explainStoredPlan(feasiblePlan());

    expect(message).toContain("feasible");
    expect(message).toContain("OPTIMAL");
    expect(message).toContain("165 minutes");
    expect(message).toContain("2 session");
    expect(message).toContain("2026-05-20");
    expect(message).toContain("Long Bike");
    expect(message).toContain("PREFERRED_LONG_BIKE_DAY_USED");
  });

  it("for infeasible plan summarizes hard violations", () => {
    const message = explainStoredPlan(
      feasiblePlan({
        status: "INFEASIBLE",
        objectiveScore: null,
        schedule: [],
        validation: {
          feasible: false,
          hardViolations: [
            {
              code: "NO_AVAILABLE_TRAINING_DAYS",
              message: "No available days can accept non-rest workouts.",
              severity: "ERROR",
            },
          ],
          warnings: [],
        },
      }),
    );

    expect(message).toContain("No valid weekly schedule");
    expect(message).toContain("NO_AVAILABLE_TRAINING_DAYS");
    expect(message).toContain("availability");
  });

  it("for ERROR status provides a user-safe message", () => {
    const message = explainStoredPlan(
      feasiblePlan({
        status: "ERROR",
        objectiveScore: null,
        schedule: [],
        validation: { feasible: false, hardViolations: [], warnings: [] },
      }),
    );

    expect(message).toContain("could not complete scheduling");
    expect(message).not.toContain("stack");
    expect(message).not.toContain("Traceback");
  });
});
