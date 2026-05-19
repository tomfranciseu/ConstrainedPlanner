const DEFAULT_BASE_URL = "https://intervals.icu/api/v1";

export function getIntervalsApiBaseUrl(): string {
  const configured = process.env.INTERVALS_API_BASE?.trim();
  return (configured && configured.length > 0 ? configured : DEFAULT_BASE_URL).replace(
    /\/$/,
    "",
  );
}

export interface ListRecentActivitiesQuery {
  athleteId: string;
  since: string;
  until?: string;
  baseUrl?: string;
}

/** Builds GET /athlete/{id}/activities with oldest/newest date filters (yyyy-MM-dd). */
export function buildListRecentActivitiesUrl(
  params: ListRecentActivitiesQuery,
): string {
  const baseUrl = (params.baseUrl ?? getIntervalsApiBaseUrl()).replace(/\/$/, "");
  const url = new URL(`${baseUrl}/athlete/${encodeURIComponent(params.athleteId)}/activities`);
  url.searchParams.set("oldest", params.since);
  url.searchParams.set("newest", params.until ?? formatIsoDate(new Date()));
  return url.toString();
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function subtractDaysIsoDate(reference: Date, daysBack: number): string {
  const copy = new Date(reference);
  copy.setUTCDate(copy.getUTCDate() - daysBack);
  return formatIsoDate(copy);
}
