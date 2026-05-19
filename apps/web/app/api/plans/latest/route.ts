import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { getLatestTrainingPlanForAthlete } from "@/lib/db/plan";
import { toPlanDto } from "@/lib/planning/plan-dto";

export async function GET() {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const plan = await getLatestTrainingPlanForAthlete(athlete.id);
    if (!plan) {
      return apiError("PLAN_NOT_FOUND", "No plan found for this athlete.", 404);
    }

    return apiSuccess(toPlanDto(plan));
  } catch (error) {
    return internalErrorResponse(error);
  }
}
