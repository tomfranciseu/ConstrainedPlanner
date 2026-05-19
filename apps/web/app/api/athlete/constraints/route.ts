import { z } from "zod";

import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { mapConstraintsToDto } from "@/lib/api/mappers";
import { UpdateConstraintsSchema } from "@/lib/constraints/constraints-schema";
import { updateAthleteConstraints } from "@/lib/constraints/update-athlete-constraints";

export async function GET() {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    if (!athlete.constraints) {
      return apiError(
        "CONSTRAINTS_NOT_FOUND",
        "Athlete constraints are not configured.",
        404,
      );
    }

    return apiSuccess(mapConstraintsToDto(athlete.constraints));
  } catch (error) {
    return internalErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    if (!athlete.constraints) {
      return apiError(
        "CONSTRAINTS_NOT_FOUND",
        "Athlete constraints are not configured.",
        404,
      );
    }

    const json = await request.json().catch(() => null);
    const parsed = UpdateConstraintsSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid constraints.",
        422,
        parsed.error.flatten(),
      );
    }

    const updated = await updateAthleteConstraints(athlete.id, parsed.data);
    return apiSuccess(mapConstraintsToDto(updated));
  } catch (error) {
    return internalErrorResponse(error);
  }
}
