import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/active-athlete", () => ({
  getActiveAthlete: vi.fn(),
  activeAthleteNotFoundResponse: vi.fn(),
}));

vi.mock("@/lib/db/plan", () => ({
  getTrainingPlanById: vi.fn(),
}));

import { getActiveAthlete } from "@/lib/api/active-athlete";
import { getTrainingPlanById } from "@/lib/db/plan";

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
  explanationFacts: [],
  planningRequestSnapshot: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  workouts: [],
  validationResults: [],
};

describe("GET /api/plans/:planId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getActiveAthlete).mockResolvedValue(athlete as never);
    vi.stubGlobal("fetch", vi.fn());
  });

  it("returns 404 for missing plan", async () => {
    vi.mocked(getTrainingPlanById).mockResolvedValue(null);

    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ planId: "missing" }),
    });

    expect(response.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns stored plan DTO", async () => {
    vi.mocked(getTrainingPlanById).mockResolvedValue(storedPlan as never);

    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ planId: "plan_1" }),
    });

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.planId).toBe("plan_1");
    expect(body.data).not.toHaveProperty("solverMeta");
    expect(fetch).not.toHaveBeenCalled();
  });
});
