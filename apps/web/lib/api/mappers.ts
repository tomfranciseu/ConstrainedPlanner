import type { AthleteConstraints, TrainingActivity } from "@prisma/client";

import type { ActivityDto, ConstraintsDto } from "./types";

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === "string");
}

export function mapConstraintsToDto(constraints: AthleteConstraints): ConstraintsDto {
  return {
    athleteId: constraints.athleteId,
    targetWeeklyMinutes: constraints.targetWeeklyMinutes,
    minWeeklyMinutes: constraints.minWeeklyMinutes,
    maxWeeklyMinutes: constraints.maxWeeklyMinutes,
    enforceMinimumVolume: constraints.enforceMinimumVolume,
    maxHardSessions: constraints.maxHardSessions,
    maxRunSessions: constraints.maxRunSessions,
    maxBikeSessions: constraints.maxBikeSessions,
    maxSwimSessions: constraints.maxSwimSessions,
    availableDays: asStringArray(constraints.availableDays),
    swimDays: asStringArray(constraints.swimDays),
    preferredLongBikeDay: constraints.preferredLongBikeDay,
    preferredLongRunDay: constraints.preferredLongRunDay,
    unavailableDates: asStringArray(constraints.unavailableDates),
    restDates: asStringArray(constraints.restDates),
    defaultMaxMinutesPerDay: constraints.defaultMaxMinutesPerDay,
  };
}

export function mapActivityToDto(activity: TrainingActivity): ActivityDto {
  return {
    id: activity.id,
    sport: activity.sport,
    startTime: activity.startTime.toISOString(),
    localDate: activity.localDate.toISOString().slice(0, 10),
    durationMinutes: activity.durationMinutes,
    distanceMeters: activity.distanceMeters,
    trainingLoad: activity.trainingLoad,
    intensity: activity.intensity,
  };
}
