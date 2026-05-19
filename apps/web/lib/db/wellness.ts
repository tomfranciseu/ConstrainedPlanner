import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

export async function listDailyWellnessSince(
  athleteId: string,
  since: Date,
): Promise<Prisma.DailyWellnessGetPayload<object>[]> {
  return prisma.dailyWellness.findMany({
    where: {
      athleteId,
      date: { gte: since },
    },
    orderBy: { date: "asc" },
  });
}
