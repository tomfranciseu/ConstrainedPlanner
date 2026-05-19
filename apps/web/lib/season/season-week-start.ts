import {
  formatIsoDate,
  isIsoDateInRange,
  nextMondayOnOrAfter,
} from "@/lib/planning/dates";

export function defaultWeekStartForSeasonBlueprint(season: {
  seasonStartDate: string;
  seasonEndDate: string;
}): string {
  const today = formatIsoDate(new Date());
  const { seasonStartDate, seasonEndDate } = season;

  let candidate = nextMondayOnOrAfter(today);
  if (candidate < seasonStartDate) {
    candidate = nextMondayOnOrAfter(seasonStartDate);
  }
  if (candidate > seasonEndDate) {
    return seasonStartDate;
  }
  return candidate;
}

export function clampWeekStartToSeason(
  horizonStartDate: string,
  seasonStartDate: string,
  seasonEndDate: string,
): string {
  if (isIsoDateInRange(horizonStartDate, seasonStartDate, seasonEndDate)) {
    return horizonStartDate;
  }
  return defaultWeekStartForSeasonBlueprint({ seasonStartDate, seasonEndDate });
}
