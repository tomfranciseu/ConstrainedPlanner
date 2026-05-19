const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseIsoDate(isoDate: string): Date {
  if (!ISO_DATE_RE.test(isoDate)) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const date = parseIsoDate(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return formatIsoDate(date);
}

/** Inclusive end date for a 7-day horizon starting on `startDate`. */
export function horizonEndDate(startDate: string, days = 7): string {
  return addDaysToIsoDate(startDate, days - 1);
}

export function isIsoDateInRange(
  isoDate: string,
  startInclusive: string,
  endInclusive: string,
): boolean {
  return isoDate >= startInclusive && isoDate <= endInclusive;
}

const WEEKDAY_INDEX: Record<string, number> = {
  MONDAY: 0,
  TUESDAY: 1,
  WEDNESDAY: 2,
  THURSDAY: 3,
  FRIDAY: 4,
  SATURDAY: 5,
  SUNDAY: 6,
};

/** UTC Monday-based day index (0 = Monday). */
export function isoWeekdayIndex(isoDate: string): number {
  const date = parseIsoDate(isoDate);
  const jsDay = date.getUTCDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

/** Next Monday on or after `isoDate` (returns `isoDate` when it is already Monday). */
export function nextMondayOnOrAfter(isoDate: string): string {
  const index = isoWeekdayIndex(isoDate);
  if (index === 0) {
    return isoDate;
  }
  return addDaysToIsoDate(isoDate, 7 - index);
}

export function daysBetweenInclusiveStart(startIso: string, endIso: string): number {
  const start = parseIsoDate(startIso).getTime();
  const end = parseIsoDate(endIso).getTime();
  return Math.round((end - start) / (24 * 60 * 60 * 1000));
}
