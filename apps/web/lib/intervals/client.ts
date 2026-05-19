import "server-only";

import type { IntervalsAuthHeaders } from "./auth";
import { resolveIntervalsAuthHeaders } from "./resolve-auth";
import { buildListRecentActivitiesUrl } from "./endpoints";
import { IntervalsApiError } from "./errors";
import type { IcuActivitiesResponse, IcuActivity } from "./types.external";

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 500;

export interface ListRecentActivitiesParams {
  athleteId: string;
  since: string;
  until?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function truncateBody(body: string, maxLength = 200): string {
  if (body.length <= maxLength) {
    return body;
  }
  return `${body.slice(0, maxLength)}…`;
}

function mapStatusToError(status: number, bodySnippet: string | null): IntervalsApiError {
  switch (status) {
    case 401:
      return new IntervalsApiError(
        "UNAUTHORIZED",
        "Intervals.icu returned 401 Unauthorized.",
        status,
        bodySnippet,
      );
    case 403:
      return new IntervalsApiError(
        "FORBIDDEN",
        "Intervals.icu returned 403 Forbidden.",
        status,
        bodySnippet,
      );
    case 404:
      return new IntervalsApiError(
        "NOT_FOUND",
        "Intervals.icu returned 404 Not Found.",
        status,
        bodySnippet,
      );
    case 429:
      return new IntervalsApiError(
        "RATE_LIMITED",
        "Intervals.icu returned 429 Too Many Requests.",
        status,
        bodySnippet,
      );
    default:
      if (status >= 500) {
        return new IntervalsApiError(
          "SERVER_ERROR",
          `Intervals.icu returned ${status}.`,
          status,
          bodySnippet,
        );
      }
      return new IntervalsApiError(
        "INVALID_RESPONSE",
        `Intervals.icu returned unexpected status ${status}.`,
        status,
        bodySnippet,
      );
  }
}

function shouldRetry(status: number): boolean {
  return status >= 500;
}

function parseActivitiesPayload(payload: IcuActivitiesResponse): IcuActivity[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (payload && Array.isArray(payload.activities)) {
    return payload.activities;
  }
  throw new IntervalsApiError(
    "INVALID_RESPONSE",
    "Intervals.icu activities response was not an array.",
    200,
    null,
  );
}

async function fetchActivitiesOnce(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    throw new IntervalsApiError(
      "NETWORK_ERROR",
      "Failed to reach Intervals.icu.",
      0,
      null,
      { cause: error },
    );
  }
}

export interface ListRecentActivitiesOptions {
  auth?: IntervalsAuthHeaders;
}

export async function listRecentActivities(
  params: ListRecentActivitiesParams,
  options?: ListRecentActivitiesOptions,
): Promise<IcuActivity[]> {
  const url = buildListRecentActivitiesUrl({
    athleteId: params.athleteId,
    since: params.since,
    until: params.until,
  });
  const { headers: authHeaders } =
    options?.auth ?? (await resolveIntervalsAuthHeaders());

  const requestInit: RequestInit = {
    method: "GET",
    headers: {
      Accept: "application/json",
      ...authHeaders,
    },
    cache: "no-store",
  };

  let lastError: IntervalsApiError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const response = await fetchActivitiesOnce(url, requestInit);

    if (response.ok) {
      const payload = (await response.json()) as IcuActivitiesResponse;
      return parseActivitiesPayload(payload);
    }

    const bodyText = await response.text();
    const bodySnippet = bodyText ? truncateBody(bodyText) : null;
    const apiError = mapStatusToError(response.status, bodySnippet);
    lastError = apiError;

    if (shouldRetry(response.status) && attempt < MAX_RETRIES) {
      await sleep(RETRY_DELAY_MS * (attempt + 1));
      continue;
    }

    throw apiError;
  }

  throw lastError ?? new IntervalsApiError("SERVER_ERROR", "Intervals.icu request failed.", 0);
}
