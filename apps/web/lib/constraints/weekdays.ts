export const WEEKDAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export function formatWeekdayLabel(day: Weekday): string {
  return day.charAt(0) + day.slice(1).toLowerCase();
}
