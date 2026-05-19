import "server-only";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { formatIsoDate } from "@/lib/planning/dates";
import type { SeasonPlanBlueprint } from "@/lib/contracts/season-plan";
import { SEASON_CONTRACT_VERSION } from "@/lib/contracts/season-plan";
import type { SeasonPlanWithRelations } from "@/lib/season/resolve-week-context";

const seasonInclude = {
  phases: { orderBy: { orderIndex: "asc" as const } },
  races: { orderBy: { date: "asc" as const } },
  supplements: true,
} satisfies Prisma.SeasonPlanInclude;

export async function getSeasonPlanById(
  seasonPlanId: string,
): Promise<SeasonPlanWithRelations | null> {
  return prisma.seasonPlan.findUnique({
    where: { id: seasonPlanId },
    include: seasonInclude,
  });
}

export async function listSeasonPlansForAthlete(athleteId: string) {
  return prisma.seasonPlan.findMany({
    where: { athleteId },
    orderBy: { seasonStartDate: "desc" },
    include: seasonInclude,
  });
}

export async function getActiveSeasonPlanForAthlete(athleteId: string) {
  const active = await prisma.seasonPlan.findFirst({
    where: { athleteId, status: "ACTIVE" },
    include: seasonInclude,
  });
  if (active) {
    return active;
  }

  return prisma.seasonPlan.findFirst({
    where: { athleteId },
    orderBy: { seasonStartDate: "desc" },
    include: seasonInclude,
  });
}

export async function archiveOtherActiveSeasons(
  athleteId: string,
  exceptSeasonId?: string,
): Promise<void> {
  await prisma.seasonPlan.updateMany({
    where: {
      athleteId,
      status: "ACTIVE",
      ...(exceptSeasonId ? { id: { not: exceptSeasonId } } : {}),
    },
    data: { status: "ARCHIVED" },
  });
}

export function mapSeasonToBlueprint(season: SeasonPlanWithRelations): SeasonPlanBlueprint {
  return {
    version: SEASON_CONTRACT_VERSION,
    id: season.id,
    athleteId: season.athleteId,
    name: season.name,
    planType: season.planType,
    status: season.status,
    seasonStartDate: formatIsoDate(season.seasonStartDate),
    seasonEndDate: formatIsoDate(season.seasonEndDate),
    phases: season.phases.map((phase) => ({
      id: phase.id,
      orderIndex: phase.orderIndex,
      name: phase.name,
      phaseKind: phase.phaseKind,
      startDate: formatIsoDate(phase.startDate),
      endDate: formatIsoDate(phase.endDate),
      volumeMultiplier: phase.volumeMultiplier,
      constraintOverrides: (phase.constraintOverrides ?? {}) as SeasonPlanBlueprint["phases"][0]["constraintOverrides"],
    })),
    races: season.races.map((race) => ({
      id: race.id,
      name: race.name,
      date: formatIsoDate(race.date),
      priority: race.priority,
      sportFocus: race.sportFocus ?? undefined,
      notes: race.notes ?? undefined,
    })),
    supplements: season.supplements.map((schedule) => ({
      id: schedule.id,
      phaseId: schedule.phaseId,
      supplementKind: schedule.supplementKind,
      weekdays: Array.isArray(schedule.weekdays)
        ? (schedule.weekdays as SeasonPlanBlueprint["supplements"][0]["weekdays"])
        : [],
      minSessionsPerWeek: schedule.minSessionsPerWeek,
      maxSessionsPerWeek: schedule.maxSessionsPerWeek,
    })),
  };
}

export async function listTrainingPlansForSeason(seasonPlanId: string) {
  return prisma.trainingPlan.findMany({
    where: { seasonPlanId },
    orderBy: { weekStartDate: "asc" },
    include: {
      workouts: { orderBy: { date: "asc" } },
      validationResults: { orderBy: { createdAt: "asc" } },
    },
  });
}
