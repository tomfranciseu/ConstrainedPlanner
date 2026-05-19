import { describe, expect, it } from "vitest";

import type { ConstraintsDto } from "@/lib/api/types";

import {
  constraintsDtoToFormState,
  constraintsFormStateToUpdateDto,
} from "./constraints-form";

const base: ConstraintsDto = {
  athleteId: "athlete_1",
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
  swimDays: ["FRIDAY", "TUESDAY"],
  preferredLongBikeDay: "SATURDAY",
  preferredLongRunDay: "SUNDAY",
  unavailableDates: [],
  restDates: [],
};

describe("constraints form helpers", () => {
  it("drops swim days that are not available", () => {
    const form = constraintsDtoToFormState(base);
    expect(form.swimDays).toEqual(["TUESDAY"]);

    const payload = constraintsFormStateToUpdateDto(form);
    expect(payload.swimDays).toEqual(["TUESDAY"]);
  });
});
