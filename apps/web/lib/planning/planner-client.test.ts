import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlanningRequestSchema } from "@/lib/contracts/planning";
import {
  PlannerClientError,
  callWeekOptimizer,
} from "@/lib/planning/planner-client";
import { MVP_CANDIDATE_LIBRARY } from "@/lib/planning/candidate-library";
import { buildPlanningRequest } from "@/lib/planning/build-planning-request";

const FIXTURES_DIR = path.resolve(
  __dirname,
  "../../../../packages/contracts/fixtures",
);

function loadFixture(name: string): unknown {
  return JSON.parse(readFileSync(path.join(FIXTURES_DIR, name), "utf8"));
}

const athlete = {
  id: "athlete_01",
  name: "Tom",
  timezone: "Europe/Brussels",
  createdAt: new Date(),
  updatedAt: new Date(),
};

const constraints = {
  id: "constraints_01",
  athleteId: athlete.id,
  targetWeeklyMinutes: 480,
  minWeeklyMinutes: 360,
  maxWeeklyMinutes: 600,
  enforceMinimumVolume: false,
  defaultMaxMinutesPerDay: 120,
  maxHardSessions: 2,
  maxRunSessions: 4,
  maxBikeSessions: 4,
  maxSwimSessions: 3,
  availableDays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "SATURDAY", "SUNDAY"],
  swimDays: ["TUESDAY", "FRIDAY"],
  preferredLongBikeDay: "SATURDAY" as const,
  preferredLongRunDay: "SUNDAY" as const,
  unavailableDates: ["2026-05-20"],
  restDates: ["2026-05-20"],
  forbiddenCandidateIds: [],
  objectiveWeights: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("callWeekOptimizer", () => {
  beforeEach(() => {
    vi.stubEnv("PLANNER_URL", "http://planner.test");
    vi.stubEnv("PLANNER_API_SECRET", "test-secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("rewrites localhost to 127.0.0.1 outside production", async () => {
    vi.stubEnv("PLANNER_URL", "http://localhost:8000");

    const request = PlanningRequestSchema.parse(
      loadFixture("planning-request.valid.json"),
    );
    const responseFixture = {
      ...(loadFixture("planning-response.optimal.json") as Record<string, unknown>),
      requestId: request.requestId,
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(responseFixture), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await callWeekOptimizer(request);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8000/optimize/week",
      expect.anything(),
    );
  });

  it("POSTs to /optimize/week with JSON body", async () => {
    const request = buildPlanningRequest({
      athlete,
      constraints,
      horizonStartDate: "2026-05-19",
      candidates: MVP_CANDIDATE_LIBRARY,
      activities: [],
      wellness: [],
    });

    const responseFixture = {
      ...(loadFixture("planning-response.optimal.json") as Record<string, unknown>),
      requestId: request.requestId,
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(responseFixture), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await callWeekOptimizer(request);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://planner.test/optimize/week",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "X-Planner-Api-Secret": "test-secret",
        }),
      }),
    );
    expect(response.status).toBe("OPTIMAL");
    expect(response.requestId).toBe(request.requestId);
  });

  it("rejects invalid planner response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ invalid: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const request = PlanningRequestSchema.parse(
      loadFixture("planning-request.valid.json"),
    );

    await expect(callWeekOptimizer(request)).rejects.toMatchObject({
      code: "PLANNER_INVALID_RESPONSE",
    });
    await expect(callWeekOptimizer(request)).rejects.toBeInstanceOf(PlannerClientError);
  });

  it("throws when PLANNER_URL is missing", async () => {
    vi.unstubAllEnvs();
    const request = PlanningRequestSchema.parse(
      loadFixture("planning-request.valid.json"),
    );

    await expect(callWeekOptimizer(request)).rejects.toMatchObject({
      code: "PLANNER_NOT_CONFIGURED",
    });
  });
});
