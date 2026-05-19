import "server-only";

import { IntervalsAuthMode as PrismaIntervalsAuthMode } from "@prisma/client";

import { prisma } from "@/lib/prisma";

import type { IntervalsAuthMode } from "./auth";
import { headersForSecret } from "./auth";
import { encryptCredential } from "./credentials";
import { IntervalsApiError, IntervalsConfigError } from "./errors";
import { listRecentActivities } from "./client";
import { subtractDaysIsoDate } from "./endpoints";
import {
  buildIntervalsConnectionSummary,
  type IntervalsConnectionSummary,
} from "./resolve-auth";

export type { IntervalsConnectionSummary, IntervalsCredentialSource } from "./resolve-auth";
export {
  buildIntervalsConnectionSummary,
  getConfiguredExternalAthleteId,
  resolveIntervalsAuthHeaders,
} from "./resolve-auth";

function clientAuthModeToPrisma(mode: IntervalsAuthMode): PrismaIntervalsAuthMode {
  return mode === "api_key"
    ? PrismaIntervalsAuthMode.API_KEY
    : PrismaIntervalsAuthMode.BEARER_TOKEN;
}

export interface SaveIntervalsConnectionInput {
  athleteId: string;
  externalAthleteId: string;
  authMode: IntervalsAuthMode;
  secret: string;
}

export async function saveIntervalsConnection(
  input: SaveIntervalsConnectionInput,
): Promise<IntervalsConnectionSummary> {
  const externalAthleteId = input.externalAthleteId.trim();
  const secret = input.secret.trim();
  if (!externalAthleteId || !secret) {
    throw new IntervalsConfigError("Athlete id and credential are required.");
  }

  const authHeaders = headersForSecret(input.authMode, secret);
  const since = subtractDaysIsoDate(new Date(), 7);

  try {
    await listRecentActivities(
      { athleteId: externalAthleteId, since },
      { auth: authHeaders },
    );
  } catch (error) {
    if (error instanceof IntervalsApiError && error.code === "UNAUTHORIZED") {
      throw new IntervalsConfigError(
        "Intervals.icu rejected these credentials. Check your API key or access token.",
      );
    }
    if (error instanceof IntervalsApiError && error.code === "NOT_FOUND") {
      throw new IntervalsConfigError(
        "Intervals.icu athlete was not found. Check the athlete id (e.g. i123456).",
      );
    }
    throw error;
  }

  const accessTokenRef = encryptCredential({
    mode: input.authMode,
    secret,
  });

  const record = await prisma.intervalsConnection.upsert({
    where: { athleteId: input.athleteId },
    create: {
      athleteId: input.athleteId,
      externalAthleteId,
      authMode: clientAuthModeToPrisma(input.authMode),
      accessTokenRef,
    },
    update: {
      externalAthleteId,
      authMode: clientAuthModeToPrisma(input.authMode),
      accessTokenRef,
    },
  });

  return buildIntervalsConnectionSummary(record);
}
