import { z } from "zod";

import { apiError, apiSuccess, intervalsErrorResponse } from "@/lib/api/errors";
import { getDefaultAthlete } from "@/lib/db/athlete";
import { syncRecentIntervalsActivities } from "@/lib/intervals/sync";

const SyncRequestSchema = z.object({
  daysBack: z.number().int().min(1).max(365).optional(),
});

export async function POST(request: Request) {
  try {
    const athlete = await getDefaultAthlete();
    if (!athlete) {
      return apiError(
        "ATHLETE_NOT_FOUND",
        "No active athlete found. Run the database seed.",
        404,
      );
    }

    const json = await request.json().catch(() => ({}));
    const parsed = SyncRequestSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid request body.",
        422,
        parsed.error.flatten(),
      );
    }

    const result = await syncRecentIntervalsActivities({
      athleteId: athlete.id,
      daysBack: parsed.data.daysBack ?? 90,
    });

    return apiSuccess(result);
  } catch (error) {
    return intervalsErrorResponse(error);
  }
}
