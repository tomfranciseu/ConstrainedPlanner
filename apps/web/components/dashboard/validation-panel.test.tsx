/** @vitest-environment happy-dom */
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PlanDto } from "@/lib/planning/plan-dto";

import { ValidationPanel } from "./ValidationPanel";
import { renderDashboardSection } from "./test-utils";

describe("ValidationPanel", () => {
  it("renders hard violations", () => {
    const plan: PlanDto = {
      planId: "plan_1",
      status: "INFEASIBLE",
      startDate: "2026-05-19",
      endDate: "2026-05-25",
      objectiveScore: null,
      schedule: [],
      validation: {
        feasible: false,
        hardViolations: [
          {
            code: "NO_SWIM_DAYS",
            message: "Swim sessions are allowed but swimDays is empty.",
            severity: "ERROR",
          },
        ],
        warnings: [],
      },
      explanationFacts: [],
    };

    renderDashboardSection(<ValidationPanel plan={plan} />, ["validation"]);
    expect(screen.getByText("NO_SWIM_DAYS")).toBeTruthy();
    expect(screen.getByText(/swimDays is empty/i)).toBeTruthy();
  });
});
