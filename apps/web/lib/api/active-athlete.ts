import "server-only";

import type { NextResponse } from "next/server";

import { getDefaultAthlete, type AthleteWithDefaults } from "@/lib/db/athlete";

import { apiError } from "./errors";

export const ACTIVE_ATHLETE_NOT_FOUND = {
  code: "ATHLETE_NOT_FOUND",
  message: "No active athlete found. Run the database seed.",
} as const;

/** MVP: single active athlete (seeded or first row). */
export async function getActiveAthlete(): Promise<AthleteWithDefaults | null> {
  return getDefaultAthlete();
}

export function activeAthleteNotFoundResponse(): NextResponse {
  return apiError(
    ACTIVE_ATHLETE_NOT_FOUND.code,
    ACTIVE_ATHLETE_NOT_FOUND.message,
    404,
  );
}
