export type IntervalsErrorCode =
  | "CONFIGURATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "NETWORK_ERROR"
  | "INVALID_RESPONSE"
  | "MAPPING_ERROR";

export class IntervalsError extends Error {
  readonly code: IntervalsErrorCode;

  constructor(code: IntervalsErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, { cause: options?.cause });
    this.name = "IntervalsError";
    this.code = code;
  }
}

export class IntervalsConfigError extends IntervalsError {
  constructor(message: string) {
    super("CONFIGURATION_ERROR", message);
    this.name = "IntervalsConfigError";
  }
}

export class IntervalsApiError extends IntervalsError {
  readonly status: number;
  readonly bodySnippet: string | null;

  constructor(
    code: IntervalsErrorCode,
    message: string,
    status: number,
    bodySnippet: string | null = null,
    options?: { cause?: unknown },
  ) {
    super(code, message, options);
    this.name = "IntervalsApiError";
    this.status = status;
    this.bodySnippet = bodySnippet;
  }
}

export class IntervalsMappingError extends IntervalsError {
  readonly externalId: string | null;

  constructor(message: string, externalId: string | null = null) {
    super("MAPPING_ERROR", message);
    this.name = "IntervalsMappingError";
    this.externalId = externalId;
  }
}

export function toUserSafeMessage(error: IntervalsError): string {
  switch (error.code) {
    case "CONFIGURATION_ERROR":
      return "Intervals.icu is not configured. Save credentials in the dashboard or set INTERVALS_API_KEY / INTERVALS_ACCESS_TOKEN.";
    case "UNAUTHORIZED":
    case "FORBIDDEN":
      return "Intervals.icu authentication failed. Check your credentials.";
    case "NOT_FOUND":
      return "Intervals.icu athlete was not found. Check INTERVALS_ATHLETE_ID.";
    case "RATE_LIMITED":
      return "Intervals.icu rate limit reached. Try again later.";
    case "SERVER_ERROR":
    case "NETWORK_ERROR":
      return "Intervals.icu is temporarily unavailable. Try again later.";
    case "INVALID_RESPONSE":
      return "Received an invalid response from Intervals.icu.";
    case "MAPPING_ERROR":
      return "One or more activities could not be imported.";
    default:
      return "Intervals.icu sync failed.";
  }
}
