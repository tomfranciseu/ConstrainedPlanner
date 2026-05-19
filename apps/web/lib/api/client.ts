"use client";

import type {
  ActivitiesListDto,
  ApiErrorBody,
  ApiResult,
  AthleteDto,
  ConstraintsDto,
  UpdateConstraintsDto,
  ExplainPlanDto,
  IntervalsStatusDto,
  IntervalsSyncResultDto,
  SaveIntervalsConnectionDto,
  PlanDto,
} from "./types";

async function parseResponse<T>(response: Response): Promise<ApiResult<T>> {
  const json = (await response.json().catch(() => null)) as
    | { data: T }
    | ApiErrorBody
    | null;

  if (!response.ok || !json || !("data" in json)) {
    const error =
      json && "error" in json
        ? json.error
        : {
            code: "REQUEST_FAILED",
            message: "Something went wrong. Please try again.",
          };
    return { ok: false, error, status: response.status };
  }

  return { ok: true, data: json.data, status: response.status };
}

async function apiGet<T>(path: string): Promise<ApiResult<T>> {
  const response = await fetch(path, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  return parseResponse<T>(response);
}

async function apiPost<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  const response = await fetch(path, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return parseResponse<T>(response);
}

export function getAthlete() {
  return apiGet<AthleteDto>("/api/athlete");
}

export function getConstraints() {
  return apiGet<ConstraintsDto>("/api/athlete/constraints");
}

export function updateConstraints(body: UpdateConstraintsDto) {
  return apiPut<ConstraintsDto>("/api/athlete/constraints", body);
}

export function getActivities(limit = 10) {
  return apiGet<ActivitiesListDto>(`/api/activities?limit=${limit}`);
}

export function getIntervalsStatus() {
  return apiGet<IntervalsStatusDto>("/api/intervals/status");
}

export function saveIntervalsConnection(body: SaveIntervalsConnectionDto) {
  return apiPut<IntervalsStatusDto>("/api/intervals/connection", body);
}

async function apiPut<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  const response = await fetch(path, {
    method: "PUT",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return parseResponse<T>(response);
}

export function getLatestPlan() {
  return apiGet<PlanDto>("/api/plans/latest");
}

export function syncIntervals(daysBack = 90) {
  return apiPost<IntervalsSyncResultDto>("/api/intervals/sync", { daysBack });
}

export function generateWeekPlan(horizonStartDate: string) {
  return apiPost<PlanDto>("/api/plans/generate-week", { horizonStartDate });
}

export function explainPlan(planId: string) {
  return apiPost<ExplainPlanDto>(`/api/plans/${planId}/explain`, {
    mode: "deterministic",
  });
}

export function userSafeMessage(error: ApiErrorBody["error"]): string {
  const base = error.message || "Something went wrong. Please try again.";
  if (error.details && typeof error.details === "object") {
    const flattened = error.details as { fieldErrors?: Record<string, string[]>; formErrors?: string[] };
    const fieldMessages = flattened.fieldErrors
      ? Object.entries(flattened.fieldErrors).flatMap(([field, messages]) =>
          messages.map((message) => `${field}: ${message}`),
        )
      : [];
    const formMessages = flattened.formErrors ?? [];
    const extra = [...formMessages, ...fieldMessages].join(" ");
    if (extra) {
      return `${base} ${extra}`.trim();
    }
  }
  return base;
}

export function listSeasons() {
  return apiGet<import("./season-types").SeasonPlanDto[]>("/api/seasons");
}

export function getSeason(seasonId: string) {
  return apiGet<import("./season-types").SeasonPlanDto>(`/api/seasons/${seasonId}`);
}

export function createSeason(body: import("./season-types").CreateSeasonPlanDto) {
  return apiPost<import("./season-types").SeasonPlanDto>("/api/seasons", body);
}

export function updateSeason(
  seasonId: string,
  body: import("./season-types").UpdateSeasonPlanDto,
) {
  return apiPut<import("./season-types").SeasonPlanDto>(`/api/seasons/${seasonId}`, body);
}

export function replaceSeasonRaces(
  seasonId: string,
  body: import("./season-types").ReplaceSeasonRacesDto,
) {
  return apiPut<import("./season-types").SeasonPlanDto>(
    `/api/seasons/${seasonId}/races`,
    body,
  );
}

export function generateSeasonWeeks(
  seasonId: string,
  body: import("./season-types").GenerateSeasonWeeksDto = {},
) {
  return apiPost<PlanDto[]>(`/api/seasons/${seasonId}/generate-weeks`, body);
}

export function getSeasonPlans(seasonId: string) {
  return apiGet<PlanDto[]>(`/api/seasons/${seasonId}/plans`);
}
