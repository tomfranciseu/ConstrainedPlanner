import type { ActivityDto } from "@/lib/api/types";
import type { PlanDto, PlanScheduleEntryDto } from "@/lib/planning/plan-dto";

export function addIsoDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function eachDayInHorizon(startDate: string, endDate: string): string[] {
  const days: string[] = [];
  let current = startDate;
  while (current <= endDate) {
    days.push(current);
    current = addIsoDays(current, 1);
  }
  return days;
}

export type WeekDayView = {
  date: string;
  entry: PlanScheduleEntryDto | null;
};

export function buildWeekDayViews(plan: PlanDto): WeekDayView[] {
  const byDate = new Map(plan.schedule.map((entry) => [entry.date, entry]));
  return eachDayInHorizon(plan.startDate, plan.endDate).map((date) => ({
    date,
    entry: byDate.get(date) ?? null,
  }));
}

export type ActivitySummary = {
  count: number;
  totalMinutes: number;
  mostRecentDate: string | null;
  bySport: Record<string, number>;
};

export function summarizeActivities(items: ActivityDto[]): ActivitySummary {
  const bySport: Record<string, number> = {};
  let totalMinutes = 0;
  let mostRecentDate: string | null = null;

  for (const item of items) {
    bySport[item.sport] = (bySport[item.sport] ?? 0) + 1;
    totalMinutes += item.durationMinutes;
    if (!mostRecentDate || item.localDate > mostRecentDate) {
      mostRecentDate = item.localDate;
    }
  }

  return {
    count: items.length,
    totalMinutes,
    mostRecentDate,
    bySport,
  };
}

export function todayInTimeZone(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
}

export function isRestEntry(entry: PlanScheduleEntryDto): boolean {
  return (
    entry.sport === "REST" ||
    entry.intensity === "REST" ||
    entry.candidateId === "REST"
  );
}

export function planStatusChipClass(status: PlanDto["status"]): string {
  switch (status) {
    case "OPTIMAL":
      return "bg-success-100 text-success-900";
    case "FEASIBLE":
      return "bg-warning-100 text-warning-900";
    case "INFEASIBLE":
    case "ERROR":
      return "bg-danger-100 text-danger-900";
    default:
      return "bg-default-100 text-default-700";
  }
}

export const PLAN_GENERATION_SUCCESS_STATUSES = new Set([
  "OPTIMAL",
  "FEASIBLE",
  "INFEASIBLE",
]);

export function planTypeLabel(planType: string): string {
  switch (planType) {
    case "TRIATHLON":
      return "Triathlon";
    case "RUNNING":
      return "Running";
    case "CYCLING":
      return "Cycling";
    default:
      return planType;
  }
}

export function seasonStatusChipClass(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "bg-success-100 text-success-900";
    case "DRAFT":
      return "bg-warning-100 text-warning-900";
    case "ARCHIVED":
      return "bg-default-100 text-default-600";
    default:
      return "bg-default-100 text-default-700";
  }
}

export function phaseKindChipClass(phaseKind: string): string {
  switch (phaseKind) {
    case "BASE":
      return "bg-sky-100 text-sky-900";
    case "BUILD":
      return "bg-orange-100 text-orange-900";
    case "PEAK":
      return "bg-rose-100 text-rose-900";
    case "TAPER":
      return "bg-violet-100 text-violet-900";
    case "RECOVERY":
      return "bg-emerald-100 text-emerald-900";
    default:
      return "bg-default-100 text-default-700";
  }
}

export function racePriorityChipClass(priority: string): string {
  switch (priority) {
    case "A":
      return "bg-rose-100 text-rose-900";
    case "B":
      return "bg-amber-100 text-amber-900";
    case "C":
      return "bg-default-100 text-default-700";
    default:
      return "bg-default-100 text-default-700";
  }
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
