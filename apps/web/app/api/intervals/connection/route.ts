import { z } from "zod";

import {
  activeAthleteNotFoundResponse,
  getActiveAthlete,
} from "@/lib/api/active-athlete";
import { apiError, apiSuccess, internalErrorResponse } from "@/lib/api/errors";
import { saveIntervalsConnection } from "@/lib/intervals/connection";
import { IntervalsConfigError } from "@/lib/intervals/errors";
import { buildIntervalsConnectionSummary } from "@/lib/intervals/resolve-auth";

const SaveConnectionSchema = z
  .object({
    externalAthleteId: z
      .string()
      .trim()
      .min(1, "Athlete id is required.")
      .regex(/^[a-z]?\d+$/i, "Use your Intervals.icu athlete id (e.g. i123456)."),
    authMode: z.enum(["api_key", "bearer_token"]),
    apiKey: z.string().trim().optional(),
    accessToken: z.string().trim().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.authMode === "api_key" && !value.apiKey) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "API key is required.",
        path: ["apiKey"],
      });
    }
    if (value.authMode === "bearer_token" && !value.accessToken) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Access token is required.",
        path: ["accessToken"],
      });
    }
  });

export async function PUT(request: Request) {
  try {
    const athlete = await getActiveAthlete();
    if (!athlete) {
      return activeAthleteNotFoundResponse();
    }

    const json = await request.json().catch(() => null);
    const parsed = SaveConnectionSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Invalid connection settings.",
        422,
        parsed.error.flatten(),
      );
    }

    const secret =
      parsed.data.authMode === "api_key"
        ? parsed.data.apiKey!
        : parsed.data.accessToken!;

    const summary = await saveIntervalsConnection({
      athleteId: athlete.id,
      externalAthleteId: parsed.data.externalAthleteId,
      authMode: parsed.data.authMode,
      secret,
    });

    return apiSuccess(summary);
  } catch (error) {
    if (error instanceof IntervalsConfigError) {
      return apiError(error.code, error.message, 422);
    }
    return intervalsErrorResponse(error);
  }
}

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
