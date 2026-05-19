import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { ReplaceSeasonSupplementsSchema } from "@/lib/contracts/season-plan";
import { getSeasonPlanById, mapSeasonToBlueprint } from "@/lib/db/season";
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
    const parsed = ReplaceSeasonSupplementsSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid supplements body.",
        422,
        parsed.error.flatten(),
      );
    }

    const phaseIds = new Set(season.phases.map((phase) => phase.id));
    for (const schedule of parsed.data.supplements) {
      if (schedule.phaseId && !phaseIds.has(schedule.phaseId)) {
        return apiError(
          "VALIDATION_ERROR",
          `Unknown phaseId ${schedule.phaseId} for supplement schedule.`,
          422,
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.supplementSchedule.deleteMany({ where: { seasonPlanId: id } });
      if (parsed.data.supplements.length > 0) {
        await tx.supplementSchedule.createMany({
          data: parsed.data.supplements.map((schedule) => ({
            seasonPlanId: id,
            phaseId: schedule.phaseId ?? null,
            supplementKind: schedule.supplementKind,
            weekdays: schedule.weekdays,
            minSessionsPerWeek: schedule.minSessionsPerWeek,
            maxSessionsPerWeek: schedule.maxSessionsPerWeek,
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
