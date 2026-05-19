import { NextResponse } from "next/server";

import {
  IntervalsApiError,
  IntervalsConfigError,
  IntervalsError,
  toUserSafeMessage,
} from "@/lib/intervals/errors";
import { PlannerClientError } from "@/lib/planning/planner-client";

export function apiSuccess<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data }, { status });
}

export function apiError(
  code: string,
  message: string,
  status: number,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status },
  );
}

export function plannerErrorResponse(error: unknown): NextResponse {
  if (error instanceof PlannerClientError) {
    const message =
      process.env.NODE_ENV !== "production"
        ? error.message
        : "Unable to generate a plan right now.";
    return apiError(error.code, message, 502);
  }

  return apiError("INTERNAL_ERROR", "An unexpected error occurred.", 500);
}

export function internalErrorResponse(error: unknown): NextResponse {
  if (process.env.NODE_ENV !== "production" && error instanceof Error) {
    console.error(error);
  }

  return apiError("INTERNAL_ERROR", "An unexpected error occurred.", 500);
}

export function intervalsErrorResponse(error: unknown): NextResponse {
  if (error instanceof IntervalsConfigError) {
    return apiError(error.code, toUserSafeMessage(error), 503);
  }

  if (error instanceof IntervalsApiError) {
    const status =
      error.code === "RATE_LIMITED"
        ? 502
        : error.code === "NOT_FOUND"
          ? 404
          : 502;
    return apiError(error.code, toUserSafeMessage(error), status);
  }

  if (error instanceof IntervalsError) {
    return apiError(error.code, toUserSafeMessage(error), 502);
  }

  return apiError("INTERNAL_ERROR", "An unexpected error occurred.", 500);
}
