import "server-only";

import { listRecentTrainingActivities } from "@/lib/db/activity";
import { getActiveAthlete } from "@/lib/api/active-athlete";
import { getLatestTrainingPlanForAthlete } from "@/lib/db/plan";
import { getActiveSeasonPlanForAthlete, listSeasonPlansForAthlete, mapSeasonToBlueprint } from "@/lib/db/season";
import { buildIntervalsConnectionSummary } from "@/lib/intervals/resolve-auth";
import { toPlanDto } from "@/lib/planning/plan-dto";

import type {
  ActivitiesListDto,
  AthleteDto,
  ConstraintsDto,
  IntervalsStatusDto,
  PlanDto,
} from "./types";
import type { SeasonPlanDto } from "./season-types";
import { mapActivityToDto, mapConstraintsToDto } from "./mappers";

export type DashboardInitialData = {
  athlete: AthleteDto | null;
  constraints: ConstraintsDto | null;
  intervalsStatus: IntervalsStatusDto | null;
  activities: ActivitiesListDto | null;
  latestPlan: PlanDto | null;
  seasons: SeasonPlanDto[];
  activeSeason: SeasonPlanDto | null;
};

export async function loadDashboardData(): Promise<DashboardInitialData> {
  const athleteRecord = await getActiveAthlete();

  if (!athleteRecord) {
    return {
      athlete: null,
      constraints: null,
      intervalsStatus: null,
      activities: null,
      latestPlan: null,
      seasons: [],
      activeSeason: null,
    };
  }

  const athlete: AthleteDto = {
    id: athleteRecord.id,
    name: athleteRecord.name,
    timezone: athleteRecord.timezone,
  };

  const constraints = athleteRecord.constraints
    ? mapConstraintsToDto(athleteRecord.constraints)
    : null;

  const intervalsStatus = await buildIntervalsConnectionSummary(
    athleteRecord.intervalsConnection,
  );

  const activityRows = await listRecentTrainingActivities(athleteRecord.id, {
    limit: 10,
  });
  const activities: ActivitiesListDto = {
    items: activityRows.map(mapActivityToDto),
    nextCursor: null,
  };

  const latestPlanRecord = await getLatestTrainingPlanForAthlete(athleteRecord.id);
  const latestPlan = latestPlanRecord ? toPlanDto(latestPlanRecord) : null;

  const seasonRecords = await listSeasonPlansForAthlete(athleteRecord.id);
  const seasons = seasonRecords.map(mapSeasonToBlueprint);
  const activeSeasonRecord = await getActiveSeasonPlanForAthlete(athleteRecord.id);
  const activeSeason = activeSeasonRecord ? mapSeasonToBlueprint(activeSeasonRecord) : null;

  return {
    athlete,
    constraints,
    intervalsStatus,
    activities,
    latestPlan,
    seasons,
    activeSeason,
  };
}
