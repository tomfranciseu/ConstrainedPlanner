import { describe, expect, it } from "vitest";

import type { AthleteConstraints } from "@prisma/client";

import { deriveWeeklyConstraints } from "./derive-weekly-constraints";
import { applyRaceModifiers } from "./race-modifiers";
import { selectCandidatesForPlanType } from "./select-candidates";
import { buildPhasesFromTemplate } from "./phase-templates";

const baseConstraints = {
  targetWeeklyMinutes: 480,
  minWeeklyMinutes: 360,
  maxWeeklyMinutes: 600,
  enforceMinimumVolume: false,
  defaultMaxMinutesPerDay: 120,
  maxHardSessions: 2,
  maxRunSessions: 4,
  maxBikeSessions: 4,
  maxSwimSessions: 3,
  availableDays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"],
  swimDays: ["TUESDAY"],
  unavailableDates: [],
  restDates: [],
  forbiddenCandidateIds: [],
  preferredLongBikeDay: "SATURDAY",
  preferredLongRunDay: "SUNDAY",
  objectiveWeights: null,
} as unknown as AthleteConstraints;

describe("season materialization", () => {
  it("builds triathlon-16w phases covering the season window", () => {
    const phases = buildPhasesFromTemplate("triathlon-16w", "2026-05-19");
    expect(phases[0].startDate).toBe("2026-05-19");
    expect(phases[phases.length - 1].endDate).toBe("2026-09-07");
  });

  it("forbids bike and swim candidates for running plan type", () => {
    const candidates = selectCandidatesForPlanType("RUNNING");
    expect(candidates.some((candidate) => candidate.sport === "BIKE")).toBe(false);
    expect(candidates.some((candidate) => candidate.sport === "RUN")).toBe(true);
  });

  it("applies A-race taper volume reduction", () => {
    const result = applyRaceModifiers(
      "2026-08-11",
      [{ name: "A Race", date: "2026-08-15", priority: "A" }],
      { targetWeeklyMinutes: 500, maxWeeklyMinutes: 600 },
    );
    expect(result.overrides.targetWeeklyMinutes).toBeLessThan(500);
    expect(result.extraForbiddenIds).toContain("RUN_HARD_60");
  });

  it("derives supplement strength constraints", () => {
    const { constraints } = deriveWeeklyConstraints({
      athleteConstraints: baseConstraints,
      planType: "TRIATHLON",
      horizonStartDate: "2026-05-19",
      phaseOverrides: {},
      volumeMultiplier: 1,
      races: [],
      supplements: [
        {
          phaseId: null,
          supplementKind: "CORE",
          weekdays: ["MONDAY", "WEDNESDAY"],
          minSessionsPerWeek: 1,
          maxSessionsPerWeek: 2,
        },
      ],
      phaseId: null,
    });

    expect(constraints.strengthDays).toEqual(
      expect.arrayContaining(["MONDAY", "WEDNESDAY"]),
    );
    expect(constraints.requiredStrengthSessionsMin).toBe(1);
  });
});
