import { z } from "zod";

import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, plannerErrorResponse } from "@/lib/api/errors";
import { listTrainingActivitiesSinceLocalDate } from "@/lib/db/activity";
import { listDailyWellnessSince } from "@/lib/db/wellness";
import { PlanningRequestSchema } from "@/lib/contracts/planning";
import { MVP_CANDIDATE_LIBRARY } from "@/lib/planning/candidate-library";
import { buildPlanningRequest } from "@/lib/planning/build-planning-request";
import { addDaysToIsoDate, parseIsoDate } from "@/lib/planning/dates";
import { toPlanDto } from "@/lib/planning/plan-dto";
import { persistPlanningResponse } from "@/lib/planning/plan-persistence";
import { callWeekOptimizer } from "@/lib/planning/planner-client";

const ACTIVITY_LOOKBACK_DAYS = 30;
const WELLNESS_LOOKBACK_DAYS = 14;

const GenerateWeekRequestSchema = z.object({
  horizonStartDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date YYYY-MM-DD"),
});

export async function POST(request: Request) {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    if (!athlete.constraints) {
      return apiError(
        "CONSTRAINTS_NOT_FOUND",
        "Athlete constraints are not configured.",
        400,
      );
    }

    const json = await request.json().catch(() => null);
    const parsed = GenerateWeekRequestSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid request body.",
        422,
        parsed.error.flatten(),
      );
    }

    const { horizonStartDate } = parsed.data;
    const activitySince = parseIsoDate(
      addDaysToIsoDate(horizonStartDate, -ACTIVITY_LOOKBACK_DAYS),
    );
    const wellnessSince = parseIsoDate(
      addDaysToIsoDate(horizonStartDate, -WELLNESS_LOOKBACK_DAYS),
    );

    const [activities, wellness] = await Promise.all([
      listTrainingActivitiesSinceLocalDate(athlete.id, activitySince),
      listDailyWellnessSince(athlete.id, wellnessSince),
    ]);

    const planningRequest = buildPlanningRequest({
      athlete,
      constraints: athlete.constraints,
      activities,
      wellness,
      horizonStartDate,
      candidates: MVP_CANDIDATE_LIBRARY,
    });

    PlanningRequestSchema.parse(planningRequest);

    const planningResponse = await callWeekOptimizer(planningRequest);

    const storedPlan = await persistPlanningResponse({
      athleteId: athlete.id,
      request: planningRequest,
      response: planningResponse,
    });

    return apiSuccess(toPlanDto(storedPlan));
  } catch (error) {
    if (error instanceof Error && error.name === "PlanPersistenceError") {
      return apiError("PERSISTENCE_ERROR", "Unable to store the generated plan.", 500);
    }

    return plannerErrorResponse(error);
  }
}
