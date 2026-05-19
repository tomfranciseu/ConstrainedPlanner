import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { getSeasonPlanById, listTrainingPlansForSeason } from "@/lib/db/season";
import { toPlanDto } from "@/lib/planning/plan-dto";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const { id } = await context.params;
    const season = await getSeasonPlanById(id);
    if (!season || season.athleteId !== athlete.id) {
      return apiError("SEASON_NOT_FOUND", "Season plan not found.", 404);
    }

    const plans = await listTrainingPlansForSeason(id);
    return apiSuccess(plans.map(toPlanDto));
  } catch (error) {
    return internalErrorResponse(error);
  }
}
