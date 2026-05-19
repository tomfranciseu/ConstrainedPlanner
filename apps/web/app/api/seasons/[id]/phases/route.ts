import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { ReplaceSeasonPhasesSchema } from "@/lib/contracts/season-plan";
import { getSeasonPlanById, mapSeasonToBlueprint } from "@/lib/db/season";
import { parseIsoDate } from "@/lib/planning/dates";
import { prisma } from "@/lib/prisma";
import { validatePhasesCoverSeason, SeasonPhaseValidationError } from "@/lib/season/validate-phases";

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
    const parsed = ReplaceSeasonPhasesSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid phases body.",
        422,
        parsed.error.flatten(),
      );
    }

    const seasonStart = season.seasonStartDate.toISOString().slice(0, 10);
    const seasonEnd = season.seasonEndDate.toISOString().slice(0, 10);
    validatePhasesCoverSeason(parsed.data.phases, seasonStart, seasonEnd);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.seasonPhase.deleteMany({ where: { seasonPlanId: id } });
      await tx.seasonPlan.update({
        where: { id },
        data: {
          phases: {
            create: parsed.data.phases.map((phase) => ({
              orderIndex: phase.orderIndex,
              name: phase.name,
              phaseKind: phase.phaseKind,
              startDate: parseIsoDate(phase.startDate),
              endDate: parseIsoDate(phase.endDate),
              volumeMultiplier: phase.volumeMultiplier,
              constraintOverrides: phase.constraintOverrides,
            })),
          },
        },
      });

      return getSeasonPlanById(id);
    });

    if (!updated) {
      return apiError("SEASON_NOT_FOUND", "Season plan not found after update.", 404);
    }

    return apiSuccess(mapSeasonToBlueprint(updated));
  } catch (error) {
    if (error instanceof SeasonPhaseValidationError) {
      return apiError("VALIDATION_ERROR", error.message, 422);
    }
    return internalErrorResponse(error);
  }
}
