import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiSuccess, internalErrorResponse } from "@/lib/api/errors";

export async function GET() {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    return apiSuccess({
      id: athlete.id,
      name: athlete.name,
      timezone: athlete.timezone,
    });
  } catch (error) {
    return internalErrorResponse(error);
  }
}
