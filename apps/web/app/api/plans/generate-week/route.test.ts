import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlanningResponseSchema } from "@/lib/contracts/planning";
import { PlannerClientError } from "@/lib/planning/planner-client";

vi.mock("@/lib/db/athlete", () => ({
  getDefaultAthlete: vi.fn(),
}));

vi.mock("@/lib/db/activity", () => ({
  listTrainingActivitiesSinceLocalDate: vi.fn(),
}));

vi.mock("@/lib/db/wellness", () => ({
  listDailyWellnessSince: vi.fn(),
}));

vi.mock("@/lib/planning/planner-client", () => ({
  callWeekOptimizer: vi.fn(),
  PlannerClientError: class PlannerClientError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.name = "PlannerClientError";
      this.code = code;
    }
  },
}));

vi.mock("@/lib/planning/plan-persistence", () => ({
  persistPlanningResponse: vi.fn(),
}));

import { getDefaultAthlete } from "@/lib/db/athlete";
import { listTrainingActivitiesSinceLocalDate } from "@/lib/db/activity";
import { listDailyWellnessSince } from "@/lib/db/wellness";
import { callWeekOptimizer } from "@/lib/planning/planner-client";
import { persistPlanningResponse } from "@/lib/planning/plan-persistence";

import { POST } from "./route";

const FIXTURES_DIR = path.resolve(
  process.cwd(),
  "../../packages/contracts/fixtures",
);

function loadFixture(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path.join(FIXTURES_DIR, name), "utf8")) as Record<
    string,
    unknown
  >;
}

const athleteWithConstraints = {
  id: "athlete_db_1",
  name: "Tom",
  timezone: "Europe/Brussels",
  createdAt: new Date(),
  updatedAt: new Date(),
  intervalsConnection: null,
  constraints: {
    id: "constraints_1",
    athleteId: "athlete_db_1",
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
    preferredLongBikeDay: "SATURDAY",
    preferredLongRunDay: "SUNDAY",
    unavailableDates: [],
    restDates: [],
    forbiddenCandidateIds: [],
    objectiveWeights: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
};

function storedPlanFromResponse(
  status: "OPTIMAL" | "FEASIBLE" | "INFEASIBLE",
  response: ReturnType<typeof PlanningResponseSchema.parse>,
) {
  return {
    id: "plan_stored_1",
    athleteId: athleteWithConstraints.id,
    requestId: response.requestId,
    contractVersion: "1.1",
    status,
    startDate: new Date("2026-05-19T00:00:00.000Z"),
    endDate: new Date("2026-05-25T00:00:00.000Z"),
    objectiveScore: response.objectiveScore === null ? null : Math.round(response.objectiveScore),
    solverStatus: response.solverMeta.rawStatus,
    solverMeta: response.solverMeta,
    explanationFacts: response.explanationFacts,
    planningRequestSnapshot: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    workouts:
      response.schedule.length > 0
        ? [
            {
              id: "workout_1",
              planId: "plan_stored_1",
              date: new Date(`${response.schedule[0]!.date}T00:00:00.000Z`),
              candidateId: response.schedule[0]!.candidateId,
              sport: response.schedule[0]!.sport,
              title: response.schedule[0]!.title,
              durationMinutes: response.schedule[0]!.durationMinutes,
              intensity: response.schedule[0]!.intensity,
              purpose: response.schedule[0]!.purpose,
              isKeyWorkout: response.schedule[0]!.isKeyWorkout,
              isLongWorkout: false,
              tags: [],
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]
        : [],
    validationResults: response.validation.hardViolations.map((issue, index) => ({
      id: `val_${index}`,
      planId: "plan_stored_1",
      severity: issue.severity,
      code: issue.code,
      message: issue.message,
      date: null,
      candidateId: issue.candidateId ?? null,
      details: issue.values ?? null,
      createdAt: new Date(),
    })),
  };
}

describe("POST /api/plans/generate-week", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDefaultAthlete).mockResolvedValue(athleteWithConstraints as never);
    vi.mocked(listTrainingActivitiesSinceLocalDate).mockResolvedValue([]);
    vi.mocked(listDailyWellnessSince).mockResolvedValue([]);
  });

  it.each(["OPTIMAL", "FEASIBLE", "INFEASIBLE"] as const)(
    "returns 200 for %s planner status",
    async (status) => {
      const fixtureName =
        status === "OPTIMAL"
          ? "planning-response.optimal.json"
          : status === "FEASIBLE"
            ? "planning-response.feasible.json"
            : "planning-response.infeasible.json";

      vi.mocked(callWeekOptimizer).mockImplementation(async (request) => {
        const response = PlanningResponseSchema.parse({
          ...loadFixture(fixtureName),
          requestId: request.requestId,
        });
        return response;
      });

      vi.mocked(persistPlanningResponse).mockImplementation(async ({ response }) =>
        storedPlanFromResponse(status, response) as never,
      );

      const response = await POST(
        new Request("http://localhost/api/plans/generate-week", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ horizonStartDate: "2026-05-19" }),
        }),
      );

      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.data.status).toBe(status);
      expect(persistPlanningResponse).toHaveBeenCalledTimes(1);
    },
  );

  it("returns 502 when planner is unreachable", async () => {
    vi.mocked(callWeekOptimizer).mockRejectedValue(
      new PlannerClientError("PLANNER_NETWORK_ERROR", "Planner service is unreachable."),
    );

    const response = await POST(
      new Request("http://localhost/api/plans/generate-week", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ horizonStartDate: "2026-05-19" }),
      }),
    );

    expect(response.status).toBe(502);
    expect(persistPlanningResponse).not.toHaveBeenCalled();
  });

  it("does not persist when planner response fails validation", async () => {
    vi.mocked(callWeekOptimizer).mockRejectedValue(
      new PlannerClientError(
        "PLANNER_INVALID_RESPONSE",
        "Planner service returned an invalid planning response.",
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/plans/generate-week", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ horizonStartDate: "2026-05-19" }),
      }),
    );

    expect(response.status).toBe(502);
    expect(persistPlanningResponse).not.toHaveBeenCalled();
  });

  it("returns 422 for invalid request body", async () => {
    const response = await POST(
      new Request("http://localhost/api/plans/generate-week", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ horizonStartDate: "not-a-date" }),
      }),
    );

    expect(response.status).toBe(422);
    expect(callWeekOptimizer).not.toHaveBeenCalled();
    expect(persistPlanningResponse).not.toHaveBeenCalled();
  });
});
