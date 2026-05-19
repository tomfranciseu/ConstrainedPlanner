import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, plannerErrorResponse } from "@/lib/api/errors";
import { GenerateSeasonWeeksSchema } from "@/lib/contracts/season-plan";
import { getSeasonPlanById } from "@/lib/db/season";
import { generateSeasonWeeks } from "@/lib/season/generate-season-weeks";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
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

    const { id } = await context.params;
    const season = await getSeasonPlanById(id);
    if (!season || season.athleteId !== athlete.id) {
      return apiError("SEASON_NOT_FOUND", "Season plan not found.", 404);
    }

    if (season.phases.length === 0) {
      return apiError("SEASON_INCOMPLETE", "Season has no phases configured.", 400);
    }

    const json = await request.json().catch(() => ({}));
    const parsed = GenerateSeasonWeeksSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid generate-weeks body.",
        422,
        parsed.error.flatten(),
      );
    }

    const plans = await generateSeasonWeeks({
      season,
      athlete,
      constraints: athlete.constraints,
      horizonStartDate: parsed.data.horizonStartDate,
      weeks: parsed.data.weeks,
    });

    return apiSuccess(plans);
  } catch (error) {
    if (error instanceof Error && error.message.includes("horizonStartDate")) {
      return apiError("VALIDATION_ERROR", error.message, 422);
    }
    if (error instanceof Error && error.message.includes("No season phase")) {
      return apiError("SEASON_INCOMPLETE", error.message, 400);
    }
    return plannerErrorResponse(error);
  }
}
