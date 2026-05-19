import "server-only";

import {
  PlanningResponseSchema,
  type PlanningRequest,
  type PlanningResponse,
} from "@/lib/contracts/planning";

const DEFAULT_TIMEOUT_MS = 10_000;
const PLANNER_SECRET_HEADER = "X-Planner-Api-Secret";

export type PlannerClientErrorCode =
  | "PLANNER_NOT_CONFIGURED"
  | "PLANNER_NETWORK_ERROR"
  | "PLANNER_HTTP_ERROR"
  | "PLANNER_INVALID_JSON"
  | "PLANNER_INVALID_RESPONSE";

export class PlannerClientError extends Error {
  readonly code: PlannerClientErrorCode;

  constructor(code: PlannerClientErrorCode, message: string) {
    super(message);
    this.name = "PlannerClientError";
    this.code = code;
  }
}

function plannerUrl(): string {
  const base = process.env.PLANNER_URL?.trim();
  if (!base) {
    throw new PlannerClientError(
      "PLANNER_NOT_CONFIGURED",
      "Planner service is not configured.",
    );
  }
  let normalized = base.replace(/\/$/, "");
  // On Windows, localhost:8000 often hits a stale Docker planner while `npm run dev`
  // binds uvicorn to 127.0.0.1 only.
  if (process.env.NODE_ENV !== "production") {
    try {
      const url = new URL(normalized);
      if (url.hostname === "localhost") {
        url.hostname = "127.0.0.1";
        normalized = url.toString().replace(/\/$/, "");
      }
    } catch {
      // Keep the trimmed base when PLANNER_URL is not a valid URL.
    }
  }
  return normalized;
}

function plannerHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  const secret = process.env.PLANNER_API_SECRET?.trim();
  if (secret) {
    headers[PLANNER_SECRET_HEADER] = secret;
  }

  return headers;
}

export async function callWeekOptimizer(
  request: PlanningRequest,
  options: { timeoutMs?: number } = {},
): Promise<PlanningResponse> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${plannerUrl()}/optimize/week`, {
      method: "POST",
      headers: plannerHeaders(),
      body: JSON.stringify(request),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof PlannerClientError) {
      throw error;
    }
    throw new PlannerClientError(
      "PLANNER_NETWORK_ERROR",
      "Planner service is unreachable.",
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    let detail = "";
    try {
      const errorBody = (await response.json()) as { error?: { message?: string; details?: unknown } };
      if (errorBody.error?.message) {
        detail = errorBody.error.message;
      }
      if (process.env.NODE_ENV !== "production" && errorBody.error?.details) {
        detail = `${detail} ${JSON.stringify(errorBody.error.details)}`.trim();
      }
    } catch {
      try {
        detail = await response.text();
      } catch {
        detail = "";
      }
    }

    throw new PlannerClientError(
      "PLANNER_HTTP_ERROR",
      detail
        ? `Planner service returned HTTP ${response.status}: ${detail}`
        : `Planner service returned HTTP ${response.status}. Check that PLANNER_URL points at the local dev planner (http://127.0.0.1:8000) and stop any stale Docker planner on port 8000.`,
    );
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new PlannerClientError(
      "PLANNER_INVALID_JSON",
      "Planner service returned invalid JSON.",
    );
  }

  const parsed = PlanningResponseSchema.safeParse(json);
  if (!parsed.success) {
    const detail =
      process.env.NODE_ENV !== "production"
        ? parsed.error.issues.map((issue) => issue.message).join("; ")
        : undefined;
    throw new PlannerClientError(
      "PLANNER_INVALID_RESPONSE",
      detail
        ? `Planner service returned an invalid planning response: ${detail}`
        : "Planner service returned an invalid planning response.",
    );
  }

  if (parsed.data.requestId !== request.requestId) {
    throw new PlannerClientError(
      "PLANNER_INVALID_RESPONSE",
      "Planner response requestId does not match the planning request.",
    );
  }

  return parsed.data;
}
