import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ExternalSource, Intensity, Sport } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { IntervalsMappingError } from "./errors";
import { mapIcuActivityToTrainingActivityInput } from "./mapper";
import type { IcuActivity } from "./types.external";

const fixture = JSON.parse(
  readFileSync(join(__dirname, "__fixtures__", "activity.sample.json"), "utf8"),
) as IcuActivity;

describe("mapIcuActivityToTrainingActivityInput", () => {
  it("maps supported sport and metrics from fixture", () => {
    const mapped = mapIcuActivityToTrainingActivityInput(fixture, "athlete_01");

    expect(mapped.externalSource).toBe(ExternalSource.INTERVALS_ICU);
    expect(mapped.externalId).toBe("123456789");
    expect(mapped.sport).toBe(Sport.RUN);
    expect(mapped.durationMinutes).toBe(45);
    expect(mapped.distanceMeters).toBe(9200);
    expect(mapped.trainingLoad).toBe(52);
    expect(mapped.intensity).toBe(Intensity.MODERATE);
    expect(mapped.avgHeartRate).toBe(142);
    expect(mapped.avgPower).toBeNull();
    expect(mapped.normalizedPower).toBeNull();
    expect(mapped.avgPaceSecondsPerKm).toBe(293);
    expect(mapped.rawPayload).not.toBeNull();
  });

  it("maps unknown sport to OTHER", () => {
    const mapped = mapIcuActivityToTrainingActivityInput(
      { ...fixture, type: "Yoga", sport_type: "Yoga" },
      "athlete_01",
    );
    expect(mapped.sport).toBe(Sport.OTHER);
  });

  it("sets missing optional metrics to null", () => {
    const mapped = mapIcuActivityToTrainingActivityInput(
      {
        id: "minimal-1",
        type: "Walk",
        start_date_local: "2026-05-10T10:00:00",
        moving_time: 600,
        distance: null,
        icu_training_load: null,
        average_heartrate: null,
        average_watts: null,
        weighted_average_watts: null,
        normalized_power: null,
        icu_intensity: null,
      },
      "athlete_01",
      { includeRawPayload: false },
    );

    expect(mapped.trainingLoad).toBeNull();
    expect(mapped.intensity).toBeNull();
    expect(mapped.avgHeartRate).toBeNull();
    expect(mapped.avgPower).toBeNull();
    expect(mapped.normalizedPower).toBeNull();
    expect(mapped.avgPaceSecondsPerKm).toBeNull();
    expect(mapped.rawPayload).toBeNull();
  });

  it("normalizes duration from moving_time seconds", () => {
    const mapped = mapIcuActivityToTrainingActivityInput(
      {
        id: 99,
        type: "Ride",
        start_date_local: "2026-05-11T12:00:00",
        moving_time: 3661,
      },
      "athlete_01",
      { includeRawPayload: false },
    );
    expect(mapped.durationMinutes).toBe(61);
  });

  it("throws IntervalsMappingError when start time is missing", () => {
    expect(() =>
      mapIcuActivityToTrainingActivityInput({ id: "bad-1" }, "athlete_01"),
    ).toThrow(IntervalsMappingError);
  });
});
