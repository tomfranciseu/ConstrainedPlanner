import { z } from "zod";

import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { mapActivityToDto } from "@/lib/api/mappers";
import { listRecentTrainingActivities } from "@/lib/db/activity";

const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  since: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  sport: z.enum(["SWIM", "BIKE", "RUN", "STRENGTH", "REST", "OTHER"]).optional(),
});

export async function GET(request: Request) {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const url = new URL(request.url);
    const parsed = QuerySchema.safeParse({
      limit: url.searchParams.get("limit") ?? undefined,
      since: url.searchParams.get("since") ?? undefined,
      sport: url.searchParams.get("sport") ?? undefined,
    });

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid query parameters.",
        422,
        parsed.error.flatten(),
      );
    }

    const since = parsed.data.since
      ? new Date(`${parsed.data.since}T00:00:00.000Z`)
      : undefined;

    const items = await listRecentTrainingActivities(athlete.id, {
      limit: parsed.data.limit ?? 50,
      since,
      sport: parsed.data.sport,
    });

    return apiSuccess({
      items: items.map(mapActivityToDto),
      nextCursor: null,
    });
  } catch (error) {
    return internalErrorResponse(error);
  }
}
