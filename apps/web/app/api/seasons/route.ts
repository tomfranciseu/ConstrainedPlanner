import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { CreateSeasonPlanSchema } from "@/lib/contracts/season-plan";
import { listSeasonPlansForAthlete, mapSeasonToBlueprint } from "@/lib/db/season";
import { createSeasonPlan } from "@/lib/season/create-season";
import { SeasonPhaseValidationError } from "@/lib/season/validate-phases";

export async function GET() {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const seasons = await listSeasonPlansForAthlete(athlete.id);
    return apiSuccess(seasons.map(mapSeasonToBlueprint));
  } catch (error) {
    return internalErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const json = await request.json().catch(() => null);
    const parsed = CreateSeasonPlanSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid season plan body.",
        422,
        parsed.error.flatten(),
      );
    }

    const season = await createSeasonPlan(athlete.id, parsed.data);
    return apiSuccess(mapSeasonToBlueprint(season), 201);
  } catch (error) {
    if (error instanceof SeasonPhaseValidationError) {
      return apiError("VALIDATION_ERROR", error.message, 422);
    }
    return internalErrorResponse(error);
  }
}
