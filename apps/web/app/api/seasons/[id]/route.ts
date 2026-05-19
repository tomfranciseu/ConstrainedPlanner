import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { UpdateSeasonPlanSchema } from "@/lib/contracts/season-plan";
import {
  archiveOtherActiveSeasons,
  getSeasonPlanById,
  mapSeasonToBlueprint,
} from "@/lib/db/season";
import { parseIsoDate } from "@/lib/planning/dates";
import { prisma } from "@/lib/prisma";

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

    return apiSuccess(mapSeasonToBlueprint(season));
  } catch (error) {
    return internalErrorResponse(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const { id } = await context.params;
    const existing = await getSeasonPlanById(id);
    if (!existing || existing.athleteId !== athlete.id) {
      return apiError("SEASON_NOT_FOUND", "Season plan not found.", 404);
    }

    const json = await request.json().catch(() => null);
    const parsed = UpdateSeasonPlanSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid season update body.",
        422,
        parsed.error.flatten(),
      );
    }

    if (parsed.data.status === "ACTIVE") {
      await archiveOtherActiveSeasons(athlete.id, id);
    }

    const season = await prisma.seasonPlan.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.planType !== undefined ? { planType: parsed.data.planType } : {}),
        ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
        ...(parsed.data.seasonStartDate !== undefined
          ? { seasonStartDate: parseIsoDate(parsed.data.seasonStartDate) }
          : {}),
        ...(parsed.data.seasonEndDate !== undefined
          ? { seasonEndDate: parseIsoDate(parsed.data.seasonEndDate) }
          : {}),
      },
      include: {
        phases: { orderBy: { orderIndex: "asc" } },
        races: { orderBy: { date: "asc" } },
        supplements: true,
      },
    });

    return apiSuccess(mapSeasonToBlueprint(season));
  } catch (error) {
    return internalErrorResponse(error);
  }
}
