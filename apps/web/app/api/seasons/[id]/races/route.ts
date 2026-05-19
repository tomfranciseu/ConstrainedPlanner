import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { ReplaceSeasonRacesSchema } from "@/lib/contracts/season-plan";
import { getSeasonPlanById, mapSeasonToBlueprint } from "@/lib/db/season";
import { parseIsoDate } from "@/lib/planning/dates";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: RouteContext) {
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

    const json = await request.json().catch(() => null);
    const parsed = ReplaceSeasonRacesSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid races body.",
        422,
        parsed.error.flatten(),
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.seasonRace.deleteMany({ where: { seasonPlanId: id } });
      if (parsed.data.races.length > 0) {
        await tx.seasonRace.createMany({
          data: parsed.data.races.map((race) => ({
            seasonPlanId: id,
            name: race.name,
            date: parseIsoDate(race.date),
            priority: race.priority,
            sportFocus: race.sportFocus ?? null,
            notes: race.notes ?? null,
          })),
        });
      }
    });

    const updated = await getSeasonPlanById(id);
    if (!updated) {
      return apiError("SEASON_NOT_FOUND", "Season plan not found after update.", 404);
    }

    return apiSuccess(mapSeasonToBlueprint(updated));
  } catch (error) {
    return internalErrorResponse(error);
  }
}
