import "server-only";

import type { Athlete, AthleteConstraints, Prisma } from "@prisma/client";

import { buildPlanningRequest } from "@/lib/planning/build-planning-request";
import { addDaysToIsoDate, formatIsoDate, parseIsoDate } from "@/lib/planning/dates";
import { persistPlanningResponse } from "@/lib/planning/plan-persistence";
import { callWeekOptimizer } from "@/lib/planning/planner-client";
import { toPlanDto } from "@/lib/planning/plan-dto";
import type { PlanDto } from "@/lib/planning/plan-dto";
import { listTrainingActivitiesSinceLocalDate } from "@/lib/db/activity";
import { listDailyWellnessSince } from "@/lib/db/wellness";
import { prisma } from "@/lib/prisma";

import { resolveWeekContext, type SeasonPlanWithRelations } from "./resolve-week-context";
import {
  clampWeekStartToSeason,
  defaultWeekStartForSeasonBlueprint,
} from "./season-week-start";

export type GenerateSeasonWeeksParams = {
  season: SeasonPlanWithRelations;
  athlete: Athlete;
  constraints: AthleteConstraints;
  horizonStartDate?: string;
  weeks: number;
};

export function defaultHorizonStartForSeason(season: SeasonPlanWithRelations): string {
  return defaultWeekStartForSeasonBlueprint({
    seasonStartDate: formatIsoDate(season.seasonStartDate),
    seasonEndDate: formatIsoDate(season.seasonEndDate),
  });
}

export async function generateSeasonWeeks(
  params: GenerateSeasonWeeksParams,
): Promise<PlanDto[]> {
  const { season, athlete, constraints, weeks } = params;
  const seasonStart = formatIsoDate(season.seasonStartDate);
  const seasonEnd = formatIsoDate(season.seasonEndDate);

  const horizonStart = clampWeekStartToSeason(
    params.horizonStartDate ?? defaultHorizonStartForSeason(season),
    seasonStart,
    seasonEnd,
  );

  const results: PlanDto[] = [];

  for (let weekIndex = 0; weekIndex < weeks; weekIndex += 1) {
    const weekStart = addDaysToIsoDate(horizonStart, weekIndex * 7);
    if (weekStart > seasonEnd) {
      break;
    }

    const [activities, wellness] = await Promise.all([
      listTrainingActivitiesSinceLocalDate(
        athlete.id,
        parseIsoDate(addDaysToIsoDate(weekStart, -30)),
      ),
      listDailyWellnessSince(athlete.id, parseIsoDate(addDaysToIsoDate(weekStart, -14))),
    ]);

    const weekContext = resolveWeekContext({
      season,
      athleteConstraints: constraints,
      horizonStartDate: weekStart,
    });

    const request = buildPlanningRequest({
      athlete,
      constraints,
      activities,
      wellness,
      horizonStartDate: weekStart,
      candidates: weekContext.candidates,
      planningConstraints: weekContext.constraints,
      seasonContext: weekContext.seasonContext,
      objectiveWeightsOverride: weekContext.objectiveWeights,
    });

    const startedAt = Date.now();
    const response = await callWeekOptimizer(request);
    const durationMs = Date.now() - startedAt;

    const stored = await persistPlanningResponse({
      athleteId: athlete.id,
      request,
      response,
      seasonPlanId: season.id,
      seasonPhaseId: weekContext.phase.id,
      weekStartDate: weekStart,
    });

    await prisma.planGenerationLog.create({
      data: {
        athleteId: athlete.id,
        planId: stored.id,
        requestId: request.requestId,
        planningRequest: JSON.parse(JSON.stringify(request)) as Prisma.InputJsonValue,
        planningResponse: JSON.parse(JSON.stringify(response)) as Prisma.InputJsonValue,
        durationMs,
      },
    });

    results.push(toPlanDto(stored));
  }

  return results;
}
