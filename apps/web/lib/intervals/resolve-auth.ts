import "server-only";

import { IntervalsAuthMode as PrismaIntervalsAuthMode } from "@prisma/client";

import type { IntervalsAuthHeaders, IntervalsAuthMode } from "./auth";
import { headersForSecret } from "./auth";
import {
  decryptCredential,
  isEncryptedCredentialRef,
  isEnvCredentialRef,
  parseEnvCredentialRef,
} from "./credentials";
import { IntervalsConfigError } from "./errors";

export type IntervalsCredentialSource = "database" | "environment" | null;

export interface IntervalsConnectionSummary {
  connected: boolean;
  externalAthleteId: string | null;
  authMode: IntervalsAuthMode | null;
  credentialSource: IntervalsCredentialSource;
  lastSyncAt: string | null;
}

type ConnectionRecord = {
  externalAthleteId: string;
  authMode: PrismaIntervalsAuthMode;
  accessTokenRef: string | null;
  lastSyncAt: Date | null;
};

export function prismaAuthModeToClient(mode: PrismaIntervalsAuthMode): IntervalsAuthMode {
  if (mode === PrismaIntervalsAuthMode.API_KEY) {
    return "api_key";
  }
  if (mode === PrismaIntervalsAuthMode.BEARER_TOKEN) {
    return "bearer_token";
  }
  throw new IntervalsConfigError(
    "OAuth Intervals connections are not supported in the MVP UI yet.",
  );
}

function resolveSecretFromConnection(
  connection: ConnectionRecord,
): { secret: string; source: IntervalsCredentialSource } | null {
  const ref = connection.accessTokenRef?.trim();
  if (!ref) {
    return null;
  }

  if (isEncryptedCredentialRef(ref)) {
    const stored = decryptCredential(ref);
    return { secret: stored.secret, source: "database" };
  }

  if (isEnvCredentialRef(ref)) {
    const variable = parseEnvCredentialRef(ref);
    const value = process.env[variable]?.trim();
    if (value) {
      return { secret: value, source: "environment" };
    }
    return null;
  }

  return null;
}

export async function resolveIntervalsAuthHeaders(
  connection?: ConnectionRecord | null,
): Promise<IntervalsAuthHeaders> {
  if (connection) {
    const fromConnection = resolveSecretFromConnection(connection);
    if (fromConnection) {
      const mode = prismaAuthModeToClient(connection.authMode);
      return headersForSecret(mode, fromConnection.secret);
    }
  }

  const bearerToken = process.env.INTERVALS_ACCESS_TOKEN?.trim();
  if (bearerToken) {
    return headersForSecret("bearer_token", bearerToken);
  }

  const apiKey = process.env.INTERVALS_API_KEY?.trim();
  if (apiKey) {
    return headersForSecret("api_key", apiKey);
  }

  throw new IntervalsConfigError(
    "Missing Intervals.icu credentials. Add them below or set INTERVALS_API_KEY / INTERVALS_ACCESS_TOKEN.",
  );
}

export function getConfiguredExternalAthleteId(
  connection?: Pick<ConnectionRecord, "externalAthleteId"> | null,
): string {
  const fromConnection = connection?.externalAthleteId?.trim();
  if (fromConnection) {
    return fromConnection;
  }

  const fromEnv = process.env.INTERVALS_ATHLETE_ID?.trim();
  if (fromEnv) {
    return fromEnv;
  }

  throw new IntervalsConfigError(
    "Missing Intervals.icu athlete id. Enter it in the connection settings below.",
  );
}

export async function buildIntervalsConnectionSummary(
  connection?: ConnectionRecord | null,
): Promise<IntervalsConnectionSummary> {
  let connected = false;
  let authMode: IntervalsAuthMode | null = null;
  let credentialSource: IntervalsCredentialSource = null;

  if (connection) {
    authMode = prismaAuthModeToClient(connection.authMode);
    const resolved = resolveSecretFromConnection(connection);
    if (resolved) {
      credentialSource = resolved.source;
    }
  }

  try {
    await resolveIntervalsAuthHeaders(connection);
    connected = true;
  } catch (error) {
    if (!(error instanceof IntervalsConfigError)) {
      throw error;
    }
  }

  return {
    connected,
    externalAthleteId: connection?.externalAthleteId ?? null,
    authMode,
    credentialSource,
    lastSyncAt: connection?.lastSyncAt?.toISOString() ?? null,
  };
}
