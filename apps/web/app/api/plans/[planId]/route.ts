import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { getTrainingPlanById } from "@/lib/db/plan";
import { toPlanDto } from "@/lib/planning/plan-dto";

type RouteContext = {
  params: Promise<{ planId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const { planId } = await context.params;
    const plan = await getTrainingPlanById(planId);

    if (!plan || plan.athleteId !== athlete.id) {
      return apiError("PLAN_NOT_FOUND", "Plan not found.", 404);
    }

    return apiSuccess(toPlanDto(plan));
  } catch (error) {
    return internalErrorResponse(error);
  }
}
