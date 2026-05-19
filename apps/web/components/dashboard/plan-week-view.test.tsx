/** @vitest-environment happy-dom */
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { PlanDto } from "@/lib/planning/plan-dto";

import { PlanWeekView } from "./PlanWeekView";
import { renderDashboardSection } from "./test-utils";

const feasiblePlan: PlanDto = {
  planId: "plan_1",
  status: "OPTIMAL",
  startDate: "2026-05-19",
  endDate: "2026-05-20",
  objectiveScore: 100,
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
  ],
  validation: { feasible: true, hardViolations: [], warnings: [] },
  explanationFacts: [],
};

describe("PlanWeekView", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders scheduled workouts", () => {
    renderDashboardSection(<PlanWeekView plan={feasiblePlan} />, ["plan"]);
    expect(screen.getByText("Easy Run")).toBeTruthy();
    expect(screen.getByText("RUN")).toBeTruthy();
    expect(screen.getByText("45 min")).toBeTruthy();
  });

  it("handles INFEASIBLE empty schedule", () => {
    renderDashboardSection(
      <PlanWeekView
        plan={{
          ...feasiblePlan,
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
        }}
      />,
      ["plan"],
    );
    expect(
      screen.getByText(/no workouts could be scheduled/i),
    ).toBeTruthy();
    expect(screen.queryByText("Easy Run")).toBeNull();
  });
});
