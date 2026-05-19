import "server-only";

import type { AthleteConstraints } from "@prisma/client";

import { prisma } from "@/lib/prisma";

import type { UpdateConstraintsInput } from "./constraints-schema";

export async function updateAthleteConstraints(
  athleteId: string,
  input: UpdateConstraintsInput,
): Promise<AthleteConstraints> {
  return prisma.athleteConstraints.update({
    where: { athleteId },
    data: {
      targetWeeklyMinutes: input.targetWeeklyMinutes,
      minWeeklyMinutes: input.minWeeklyMinutes,
      maxWeeklyMinutes: input.maxWeeklyMinutes,
      enforceMinimumVolume: input.enforceMinimumVolume,
      defaultMaxMinutesPerDay: input.defaultMaxMinutesPerDay,
      maxHardSessions: input.maxHardSessions,
      maxRunSessions: input.maxRunSessions,
      maxBikeSessions: input.maxBikeSessions,
      maxSwimSessions: input.maxSwimSessions,
      availableDays: input.availableDays,
      swimDays: input.swimDays,
      preferredLongBikeDay: input.preferredLongBikeDay,
      preferredLongRunDay: input.preferredLongRunDay,
      unavailableDates: input.unavailableDates,
      restDates: input.restDates,
    },
  });
}
