import type { Prisma } from "@prisma/client";
import { ExternalSource, Intensity, Sport } from "@prisma/client";

import { IntervalsMappingError } from "./errors";
import type { IcuActivity } from "./types.external";

export type TrainingActivityUpsertInput = Omit<
  Prisma.TrainingActivityCreateInput,
  "athlete" | "id" | "createdAt" | "updatedAt"
> & {
  athleteId: string;
};

const SPORT_BY_ICU_TYPE: Record<string, Sport> = {
  run: Sport.RUN,
  running: Sport.RUN,
  ride: Sport.BIKE,
  virtualride: Sport.BIKE,
  ebikeride: Sport.BIKE,
  swim: Sport.SWIM,
  swimming: Sport.SWIM,
  weighttraining: Sport.STRENGTH,
  workout: Sport.STRENGTH,
  walk: Sport.OTHER,
  hike: Sport.OTHER,
};

function normalizeSportType(value: string | null | undefined): Sport {
  if (!value) {
    return Sport.OTHER;
  }
  const key = value.replace(/\s+/g, "").toLowerCase();
  return SPORT_BY_ICU_TYPE[key] ?? Sport.OTHER;
}

function parseStartTime(activity: IcuActivity): Date {
  const raw = activity.start_date_local ?? activity.start_date;
  if (!raw) {
    throw new IntervalsMappingError(
      "Activity is missing start_date_local/start_date.",
      stringifyExternalId(activity.id),
    );
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new IntervalsMappingError(
      "Activity start time is invalid.",
      stringifyExternalId(activity.id),
    );
  }

  return parsed;
}

function toLocalDate(startTime: Date): Date {
  const isoDate = startTime.toISOString().slice(0, 10);
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function durationMinutesFromActivity(activity: IcuActivity): number {
  const seconds = activity.moving_time ?? activity.elapsed_time;
  if (seconds === null || seconds === undefined || seconds < 0) {
    throw new IntervalsMappingError(
      "Activity is missing moving_time/elapsed_time.",
      stringifyExternalId(activity.id),
    );
  }

  return Math.max(0, Math.round(seconds / 60));
}

function mapIntensity(activity: IcuActivity): Intensity | null {
  const value = activity.icu_intensity;
  if (value === null || value === undefined) {
    return null;
  }

  if (value < 55) {
    return Intensity.EASY;
  }
  if (value < 75) {
    return Intensity.MODERATE;
  }
  if (value < 90) {
    return Intensity.HARD;
  }
  return Intensity.RACE_SPECIFIC;
}

function avgPaceSecondsPerKm(
  distanceMeters: number | null,
  durationMinutes: number,
): number | null {
  if (distanceMeters === null || distanceMeters <= 0 || durationMinutes <= 0) {
    return null;
  }

  const distanceKm = distanceMeters / 1000;
  const durationSeconds = durationMinutes * 60;
  return Math.round(durationSeconds / distanceKm);
}

function stringifyExternalId(id: number | string): string {
  return String(id);
}

export function mapIcuActivityToTrainingActivityInput(
  activity: IcuActivity,
  athleteId: string,
  options: { includeRawPayload?: boolean } = {},
): TrainingActivityUpsertInput {
  const externalId = stringifyExternalId(activity.id);
  const startTime = parseStartTime(activity);
  const durationMinutes = durationMinutesFromActivity(activity);
  const distanceMeters =
    activity.distance === null || activity.distance === undefined
      ? null
      : activity.distance;

  return {
    athleteId,
    externalSource: ExternalSource.INTERVALS_ICU,
    externalId,
    sport: normalizeSportType(activity.sport_type ?? activity.type),
    startTime,
    localDate: toLocalDate(startTime),
    durationMinutes,
    distanceMeters,
    trainingLoad:
      activity.icu_training_load ?? activity.training_load ?? null,
    intensity: mapIntensity(activity),
    avgHeartRate: activity.average_heartrate ?? null,
    avgPower: activity.average_watts ?? null,
    normalizedPower:
      activity.normalized_power ?? activity.weighted_average_watts ?? null,
    avgPaceSecondsPerKm: avgPaceSecondsPerKm(distanceMeters, durationMinutes),
    rawPayload:
      options.includeRawPayload === false
        ? undefined
        : (activity as unknown as Prisma.InputJsonValue),
  };
}
