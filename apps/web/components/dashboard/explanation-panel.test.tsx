/** @vitest-environment happy-dom */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PlanDto } from "@/lib/planning/plan-dto";

vi.mock("@/lib/api/client", () => ({
  explainPlan: vi.fn(),
  userSafeMessage: (error: { message: string }) => error.message,
}));

import { explainPlan } from "@/lib/api/client";

import { ExplanationPanel } from "./ExplanationPanel";
import { renderDashboardSection } from "./test-utils";

const plan: PlanDto = {
  planId: "plan_1",
  status: "OPTIMAL",
  startDate: "2026-05-19",
  endDate: "2026-05-25",
  objectiveScore: 100,
  schedule: [],
  validation: { feasible: true, hardViolations: [], warnings: [] },
  explanationFacts: [],
};

describe("ExplanationPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  it("calls deterministic explain endpoint", async () => {
    vi.mocked(explainPlan).mockResolvedValue({
      ok: true,
      status: 200,
      data: { message: "Your weekly plan is feasible." },
    });

    renderDashboardSection(<ExplanationPanel plan={plan} />, ["explanation"]);
    fireEvent.click(screen.getByRole("button", { name: /explain this plan/i }));

    await waitFor(() => {
      expect(explainPlan).toHaveBeenCalledWith("plan_1");
    });
    expect(screen.getByText(/feasible/i)).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });
});
