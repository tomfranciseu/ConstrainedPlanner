import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { buildIntervalsConnectionSummary } from "@/lib/intervals/resolve-auth";

export async function GET() {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const summary = await buildIntervalsConnectionSummary(athlete.intervalsConnection);
    return apiSuccess(summary);
  } catch (error) {
    return internalErrorResponse(error);
  }
}
