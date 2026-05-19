import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

import { SEED_ATHLETE_ID } from "./seed-ids";

const defaultAthleteInclude = {
  constraints: true,
  intervalsConnection: true,
} satisfies Prisma.AthleteInclude;

export type AthleteWithDefaults = Prisma.AthleteGetPayload<{
  include: typeof defaultAthleteInclude;
}>;

/** MVP: returns the seeded athlete when present, otherwise the first athlete. */
export async function getDefaultAthlete(): Promise<AthleteWithDefaults | null> {
  const seeded = await prisma.athlete.findUnique({
    where: { id: SEED_ATHLETE_ID },
    include: defaultAthleteInclude,
  });

  if (seeded) {
    return seeded;
  }

  return prisma.athlete.findFirst({
    include: defaultAthleteInclude,
    orderBy: { createdAt: "asc" },
  });
}

export async function getAthleteById(
  athleteId: string,
): Promise<AthleteWithDefaults | null> {
  return prisma.athlete.findUnique({
    where: { id: athleteId },
    include: defaultAthleteInclude,
  });
}
