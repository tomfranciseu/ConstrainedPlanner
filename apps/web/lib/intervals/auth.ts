import { IntervalsConfigError } from "./errors";

export type IntervalsAuthMode = "api_key" | "bearer_token";

export interface IntervalsAuthHeaders {
  headers: HeadersInit;
  mode: IntervalsAuthMode;
}

export function headersForSecret(
  mode: IntervalsAuthMode,
  secret: string,
): IntervalsAuthHeaders {
  const trimmed = secret.trim();
  if (!trimmed) {
    throw new IntervalsConfigError("Intervals.icu credential is empty.");
  }

  if (mode === "bearer_token") {
    return {
      mode: "bearer_token",
      headers: {
        Authorization: `Bearer ${trimmed}`,
      },
    };
  }

  const encoded = Buffer.from(`API_KEY:${trimmed}`).toString("base64");
  return {
    mode: "api_key",
    headers: {
      Authorization: `Basic ${encoded}`,
    },
  };
}

/**
 * Env-only auth (tests and legacy callers). Prefer resolveIntervalsAuthHeaders.
 */
export function buildIntervalsAuthHeaders(): IntervalsAuthHeaders {
  const bearerToken = process.env.INTERVALS_ACCESS_TOKEN?.trim();
  if (bearerToken) {
    return headersForSecret("bearer_token", bearerToken);
  }

  const apiKey = process.env.INTERVALS_API_KEY?.trim();
  if (apiKey) {
    return headersForSecret("api_key", apiKey);
  }

  throw new IntervalsConfigError(
    "Missing Intervals.icu credentials. Set INTERVALS_API_KEY or INTERVALS_ACCESS_TOKEN.",
  );
}
