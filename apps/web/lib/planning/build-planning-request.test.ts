import { Intensity, Sport } from "@prisma/client";
import { describe, expect, it } from "vitest";

import {
  buildPlanningRequest,
  computeRecentLoad,
} from "@/lib/planning/build-planning-request";
import { MVP_CANDIDATE_LIBRARY } from "@/lib/planning/candidate-library";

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
  objectiveWeights: {
    volumeCloseness: 10,
    sportDistribution: 5,
  },
  createdAt: new Date(),
  updatedAt: new Date(),
};

function dateOnly(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

describe("buildPlanningRequest", () => {
  it("excludes rawPayload from planning context", () => {
    const request = buildPlanningRequest({
      athlete,
      constraints,
      horizonStartDate: "2026-05-19",
      candidates: MVP_CANDIDATE_LIBRARY,
      activities: [
        {
          id: "act_1",
          athleteId: athlete.id,
          externalSource: "INTERVALS_ICU",
          externalId: "ext-1",
          sport: Sport.RUN,
          startTime: dateOnly("2026-05-16"),
          localDate: dateOnly("2026-05-16"),
          durationMinutes: 45,
          distanceMeters: null,
          trainingLoad: 52,
          intensity: Intensity.EASY,
          avgHeartRate: null,
          avgPower: null,
          normalizedPower: null,
          avgPaceSecondsPerKm: null,
          rawPayload: { secret: "intervals-raw" },
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      wellness: [],
    });

    expect(JSON.stringify(request)).not.toContain("rawPayload");
    expect(JSON.stringify(request)).not.toContain("intervals-raw");
  });

  it("includes REST candidate from library", () => {
    const request = buildPlanningRequest({
      athlete,
      constraints,
      horizonStartDate: "2026-05-19",
      candidates: MVP_CANDIDATE_LIBRARY,
      activities: [],
      wellness: [],
    });

    const rest = request.candidates.find((candidate) => candidate.id === "REST");
    expect(rest).toMatchObject({
      sport: "REST",
      intensity: "REST",
      durationMinutes: 0,
    });
  });

  it("computes recentLoad for the seven days before horizon start", () => {
    const activities = [
      {
        id: "run",
        athleteId: athlete.id,
        externalSource: "INTERVALS_ICU" as const,
        externalId: "run-1",
        sport: Sport.RUN,
        startTime: dateOnly("2026-05-16"),
        localDate: dateOnly("2026-05-16"),
        durationMinutes: 45,
        distanceMeters: null,
        trainingLoad: 52,
        intensity: Intensity.EASY,
        avgHeartRate: null,
        avgPower: null,
        normalizedPower: null,
        avgPaceSecondsPerKm: null,
        rawPayload: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "bike",
        athleteId: athlete.id,
        externalSource: "INTERVALS_ICU" as const,
        externalId: "bike-1",
        sport: Sport.BIKE,
        startTime: dateOnly("2026-05-15"),
        localDate: dateOnly("2026-05-15"),
        durationMinutes: 75,
        distanceMeters: null,
        trainingLoad: 88,
        intensity: Intensity.MODERATE,
        avgHeartRate: null,
        avgPower: null,
        normalizedPower: null,
        avgPaceSecondsPerKm: null,
        rawPayload: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "swim",
        athleteId: athlete.id,
        externalSource: "INTERVALS_ICU" as const,
        externalId: "swim-1",
        sport: Sport.SWIM,
        startTime: dateOnly("2026-05-14"),
        localDate: dateOnly("2026-05-14"),
        durationMinutes: 40,
        distanceMeters: null,
        trainingLoad: 45,
        intensity: Intensity.EASY,
        avgHeartRate: null,
        avgPower: null,
        normalizedPower: null,
        avgPaceSecondsPerKm: null,
        rawPayload: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    expect(computeRecentLoad(activities, "2026-05-19")).toEqual({
      runMinutes7d: 45,
      bikeMinutes7d: 75,
      swimMinutes7d: 40,
      totalMinutes7d: 160,
    });
  });

  it("uses uppercase contract enums", () => {
    const request = buildPlanningRequest({
      athlete,
      constraints,
      horizonStartDate: "2026-05-19",
      candidates: MVP_CANDIDATE_LIBRARY,
      activities: [
        {
          id: "act_1",
          athleteId: athlete.id,
          externalSource: "INTERVALS_ICU",
          externalId: "ext-1",
          sport: Sport.RUN,
          startTime: dateOnly("2026-05-16"),
          localDate: dateOnly("2026-05-16"),
          durationMinutes: 45,
          distanceMeters: null,
          trainingLoad: 52,
          intensity: Intensity.EASY,
          avgHeartRate: null,
          avgPower: null,
          normalizedPower: null,
          avgPaceSecondsPerKm: null,
          rawPayload: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      wellness: [],
    });

    expect(request.constraints.availableDays).toEqual([
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "SATURDAY",
      "SUNDAY",
    ]);
    expect(request.context.recentTraining[0]?.sport).toBe("RUN");
    expect(request.context.recentTraining[0]?.intensity).toBe("EASY");
    expect(request.horizon.days).toBe(7);
    expect(request.version).toBe("1.1");
  });
});
