import { describe, expect, it } from "vitest";

import { UpdateConstraintsSchema, parseDateList } from "./constraints-schema";

const validPayload = {
  targetWeeklyMinutes: 480,
  minWeeklyMinutes: 360,
  maxWeeklyMinutes: 600,
  enforceMinimumVolume: false,
  defaultMaxMinutesPerDay: 120,
  maxHardSessions: 2,
  maxRunSessions: 4,
  maxBikeSessions: 4,
  maxSwimSessions: 3,
  availableDays: ["MONDAY", "TUESDAY", "SATURDAY", "SUNDAY"],
  swimDays: ["TUESDAY"],
  preferredLongBikeDay: "SATURDAY",
  preferredLongRunDay: "SUNDAY",
  unavailableDates: ["2026-05-20"],
  restDates: [],
};

describe("UpdateConstraintsSchema", () => {
  it("accepts valid constraints", () => {
    const parsed = UpdateConstraintsSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
  });

  it("rejects swim day outside available days", () => {
    const parsed = UpdateConstraintsSchema.safeParse({
      ...validPayload,
      availableDays: ["MONDAY"],
      swimDays: ["TUESDAY"],
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects target above max weekly volume", () => {
    const parsed = UpdateConstraintsSchema.safeParse({
      ...validPayload,
      targetWeeklyMinutes: 700,
      maxWeeklyMinutes: 600,
    });
    expect(parsed.success).toBe(false);
  });
});

describe("parseDateList", () => {
  it("parses comma and newline separated dates", () => {
    expect(parseDateList("2026-05-20, 2026-05-21\n2026-05-22")).toEqual([
      "2026-05-20",
      "2026-05-21",
      "2026-05-22",
    ]);
  });
});
