import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/active-athlete", () => ({
  getActiveAthlete: vi.fn(),
  activeAthleteNotFoundResponse: vi.fn(),
}));

vi.mock("@/lib/db/plan", () => ({
  getLatestTrainingPlanForAthlete: vi.fn(),
}));

import { getActiveAthlete } from "@/lib/api/active-athlete";
import { getLatestTrainingPlanForAthlete } from "@/lib/db/plan";

import { GET } from "./route";

const athlete = {
  id: "athlete_db_1",
  name: "Tom",
  timezone: "Europe/Brussels",
  createdAt: new Date(),
  updatedAt: new Date(),
  constraints: null,
  intervalsConnection: null,
};

describe("GET /api/plans/latest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getActiveAthlete).mockResolvedValue(athlete as never);
    vi.stubGlobal("fetch", vi.fn());
  });

  it("returns latest plan from db helper ordered by createdAt desc", async () => {
    vi.mocked(getLatestTrainingPlanForAthlete).mockResolvedValue({
      id: "plan_latest",
      athleteId: athlete.id,
      requestId: "550e8400-e29b-41d4-a716-446655440000",
      contractVersion: "1.1",
      status: "FEASIBLE",
      startDate: new Date("2026-05-19T00:00:00.000Z"),
      endDate: new Date("2026-05-25T00:00:00.000Z"),
      objectiveScore: 200,
      solverStatus: "FEASIBLE",
      solverMeta: null,
      explanationFacts: [],
      planningRequestSnapshot: null,
      createdAt: new Date("2026-05-18T12:00:00.000Z"),
      updatedAt: new Date(),
      workouts: [],
      validationResults: [],
    } as never);

    const response = await GET();

    expect(getLatestTrainingPlanForAthlete).toHaveBeenCalledWith(athlete.id);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.planId).toBe("plan_latest");
    expect(body.data.status).toBe("FEASIBLE");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns 404 when no plan exists", async () => {
    vi.mocked(getLatestTrainingPlanForAthlete).mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
});
