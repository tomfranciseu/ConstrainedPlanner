import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/active-athlete", () => ({
  getActiveAthlete: vi.fn(),
}));

vi.mock("@/lib/constraints/update-athlete-constraints", () => ({
  updateAthleteConstraints: vi.fn(),
}));

import { getActiveAthlete } from "@/lib/api/active-athlete";
import { updateAthleteConstraints } from "@/lib/constraints/update-athlete-constraints";

import { PUT } from "./route";

const baseConstraints = {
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
  availableDays: ["MONDAY", "TUESDAY", "SATURDAY"],
  swimDays: ["TUESDAY"],
  preferredLongBikeDay: "SATURDAY" as const,
  preferredLongRunDay: "SUNDAY" as const,
  unavailableDates: [],
  restDates: [],
  forbiddenCandidateIds: [],
  objectiveWeights: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("PUT /api/athlete/constraints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getActiveAthlete).mockResolvedValue({
      id: "athlete_db_1",
      name: "Tom",
      timezone: "Europe/Brussels",
      createdAt: new Date(),
      updatedAt: new Date(),
      constraints: baseConstraints,
      intervalsConnection: null,
    });
  });

  it("updates constraints", async () => {
    vi.mocked(updateAthleteConstraints).mockResolvedValue({
      ...baseConstraints,
      targetWeeklyMinutes: 500,
    });

    const response = await PUT(
      new Request("http://localhost/api/athlete/constraints", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetWeeklyMinutes: 500,
          minWeeklyMinutes: 360,
          maxWeeklyMinutes: 600,
          enforceMinimumVolume: false,
          defaultMaxMinutesPerDay: 120,
          maxHardSessions: 2,
          maxRunSessions: 4,
          maxBikeSessions: 4,
          maxSwimSessions: 3,
          availableDays: ["MONDAY", "TUESDAY", "SATURDAY"],
          swimDays: ["TUESDAY"],
          preferredLongBikeDay: "SATURDAY",
          preferredLongRunDay: "SUNDAY",
          unavailableDates: [],
          restDates: [],
        }),
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.targetWeeklyMinutes).toBe(500);
    expect(updateAthleteConstraints).toHaveBeenCalled();
  });

  it("rejects invalid volume ordering", async () => {
    const response = await PUT(
      new Request("http://localhost/api/athlete/constraints", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...baseConstraints,
          targetWeeklyMinutes: 700,
          maxWeeklyMinutes: 600,
        }),
      }),
    );

    expect(response.status).toBe(422);
    expect(updateAthleteConstraints).not.toHaveBeenCalled();
  });
});
