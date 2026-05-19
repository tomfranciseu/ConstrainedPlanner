import { z } from "zod";

import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { getTrainingPlanById } from "@/lib/db/plan";
import { explainStoredPlan } from "@/lib/planning/plan-explainer";
import { toPlanDto } from "@/lib/planning/plan-dto";

const ExplainRequestSchema = z.object({
  mode: z.enum(["deterministic", "llm"]),
});

type RouteContext = {
  params: Promise<{ planId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const json = await request.json().catch(() => null);
    const parsed = ExplainRequestSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid request body.",
        422,
        parsed.error.flatten(),
      );
    }

    if (parsed.data.mode === "llm") {
      return apiError(
        "UNSUPPORTED_MODE",
        "LLM explanations are not available yet. Use mode \"deterministic\".",
        501,
      );
    }

    const { planId } = await context.params;
    const plan = await getTrainingPlanById(planId);

    if (!plan || plan.athleteId !== athlete.id) {
      return apiError("PLAN_NOT_FOUND", "Plan not found.", 404);
    }

    const planDto = toPlanDto(plan);
    const message = explainStoredPlan(planDto);

    return apiSuccess({ message });
  } catch (error) {
    return internalErrorResponse(error);
  }
}
