import type { PlanDto } from "@/lib/planning/plan-dto";

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export type ApiResult<T> =
  | { ok: true; data: T; status: number }
  | { ok: false; error: ApiErrorBody["error"]; status: number };

export type AthleteDto = {
  id: string;
  name: string;
  timezone: string;
};

export type ConstraintsDto = {
  athleteId: string;
  targetWeeklyMinutes: number;
  minWeeklyMinutes: number | null;
  maxWeeklyMinutes: number;
  enforceMinimumVolume: boolean;
  defaultMaxMinutesPerDay: number | null;
  maxHardSessions: number;
  maxRunSessions: number | null;
  maxBikeSessions: number | null;
  maxSwimSessions: number | null;
  availableDays: string[];
  swimDays: string[];
  preferredLongBikeDay: string | null;
  preferredLongRunDay: string | null;
  unavailableDates: string[];
  restDates: string[];
};

export type UpdateConstraintsDto = Omit<ConstraintsDto, "athleteId">;

export type ActivityDto = {
  id: string;
  sport: string;
  startTime: string;
  localDate: string;
  durationMinutes: number;
  distanceMeters: number | null;
  trainingLoad: number | null;
  intensity: string | null;
};

export type ActivitiesListDto = {
  items: ActivityDto[];
  nextCursor: string | null;
};

export type IntervalsAuthModeDto = "api_key" | "bearer_token";

export type IntervalsCredentialSourceDto = "database" | "environment" | null;

export type IntervalsStatusDto = {
  connected: boolean;
  lastSyncAt: string | null;
  externalAthleteId: string | null;
  authMode: IntervalsAuthModeDto | null;
  credentialSource: IntervalsCredentialSourceDto;
};

export type SaveIntervalsConnectionDto = {
  externalAthleteId: string;
  authMode: IntervalsAuthModeDto;
  apiKey?: string;
  accessToken?: string;
};

export type IntervalsSyncResultDto = {
  imported: number;
  updated: number;
  skipped: number;
  lastSyncAt: string;
};

export type ExplainPlanDto = {
  message: string;
};

export type { PlanDto };
