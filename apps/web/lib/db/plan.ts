import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

const planDetailInclude = {
  workouts: {
    orderBy: { date: "asc" },
  },
  validationResults: {
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.TrainingPlanInclude;

export type TrainingPlanWithDetails = Prisma.TrainingPlanGetPayload<{
  include: typeof planDetailInclude;
}>;

export async function getTrainingPlanById(
  planId: string,
): Promise<TrainingPlanWithDetails | null> {
  return prisma.trainingPlan.findUnique({
    where: { id: planId },
    include: planDetailInclude,
  });
}

export async function getLatestTrainingPlanForAthlete(
  athleteId: string,
): Promise<TrainingPlanWithDetails | null> {
  return prisma.trainingPlan.findFirst({
    where: { athleteId },
    include: planDetailInclude,
    orderBy: { createdAt: "desc" },
  });
}
