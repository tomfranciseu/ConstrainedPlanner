import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/active-athlete", () => ({
  getActiveAthlete: vi.fn(),
  activeAthleteNotFoundResponse: vi.fn(),
}));

vi.mock("@/lib/db/plan", () => ({
  getTrainingPlanById: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    trainingPlan: { update: vi.fn() },
    plannedWorkout: { deleteMany: vi.fn(), createMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { getActiveAthlete } from "@/lib/api/active-athlete";
import { getTrainingPlanById } from "@/lib/db/plan";
import { prisma } from "@/lib/prisma";

import { POST } from "./route";

const athlete = {
  id: "athlete_db_1",
  name: "Tom",
  timezone: "Europe/Brussels",
  createdAt: new Date(),
  updatedAt: new Date(),
  constraints: null,
  intervalsConnection: null,
};

const storedPlan = {
  id: "plan_1",
  athleteId: athlete.id,
  requestId: "550e8400-e29b-41d4-a716-446655440000",
  contractVersion: "1.1",
  status: "OPTIMAL" as const,
  startDate: new Date("2026-05-19T00:00:00.000Z"),
  endDate: new Date("2026-05-25T00:00:00.000Z"),
  objectiveScore: 247,
  solverStatus: "OPTIMAL",
  solverMeta: { rawStatus: "OPTIMAL" },
  explanationFacts: [
    {
      code: "PREFERRED_LONG_BIKE_DAY_USED",
      severity: "INFO",
      message: "Long bike placed on preferred day.",
    },
  ],
  planningRequestSnapshot: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  workouts: [
    {
      id: "workout_1",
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
  validationResults: [],
};

describe("POST /api/plans/:planId/explain", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getActiveAthlete).mockResolvedValue(athlete as never);
    vi.mocked(getTrainingPlanById).mockResolvedValue(storedPlan as never);
    vi.stubGlobal("fetch", vi.fn());
  });

  it("returns deterministic explanation without mutating the database", async () => {
    const response = await POST(
      new Request("http://localhost/api/plans/plan_1/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "deterministic" }),
      }),
      { params: Promise.resolve({ planId: "plan_1" }) },
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.message).toContain("feasible");
    expect(prisma.trainingPlan.update).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects mode = llm for MVP", async () => {
    const response = await POST(
      new Request("http://localhost/api/plans/plan_1/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "llm" }),
      }),
      { params: Promise.resolve({ planId: "plan_1" }) },
    );

    expect(response.status).toBe(501);
    expect(getTrainingPlanById).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns 422 for invalid request body", async () => {
    const response = await POST(
      new Request("http://localhost/api/plans/plan_1/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "magic" }),
      }),
      { params: Promise.resolve({ planId: "plan_1" }) },
    );

    expect(response.status).toBe(422);
    expect(getTrainingPlanById).not.toHaveBeenCalled();
  });
});
