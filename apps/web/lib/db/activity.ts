import type { Prisma, Sport } from "@prisma/client";

import { prisma } from "@/lib/prisma";

export async function listRecentTrainingActivities(
  athleteId: string,
  options: {
    since?: Date;
    sport?: Sport;
    limit?: number;
  } = {},
): Promise<Prisma.TrainingActivityGetPayload<object>[]> {
  const { since, sport, limit = 50 } = options;

  return prisma.trainingActivity.findMany({
    where: {
      athleteId,
      ...(since ? { startTime: { gte: since } } : {}),
      ...(sport ? { sport } : {}),
    },
    orderBy: { startTime: "desc" },
    take: limit,
  });
}

export async function listTrainingActivitiesSinceLocalDate(
  athleteId: string,
  sinceLocalDate: Date,
): Promise<Prisma.TrainingActivityGetPayload<object>[]> {
  return prisma.trainingActivity.findMany({
    where: {
      athleteId,
      localDate: { gte: sinceLocalDate },
    },
    orderBy: { localDate: "asc" },
  });
}
