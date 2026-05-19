import { Chip } from "@heroui/react";

import type { PlanDto } from "@/lib/planning/plan-dto";
import { buildWeekDayViews, isRestEntry, planStatusChipClass } from "@/lib/dashboard/utils";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type PlanWeekViewProps = {
  plan: PlanDto | null;
};

function formatDayLabel(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function sportChipClass(sport: string): string {
  switch (sport) {
    case "RUN":
      return "bg-orange-100 text-orange-900";
    case "BIKE":
      return "bg-sky-100 text-sky-900";
    case "SWIM":
      return "bg-cyan-100 text-cyan-900";
    case "REST":
      return "bg-default-100 text-default-600";
    case "STRENGTH":
      return "bg-violet-100 text-violet-900";
    default:
      return "bg-default-100 text-default-700";
  }
}

export function PlanWeekView({ plan }: PlanWeekViewProps) {
  const titleExtra = plan ? (
    <Chip size="sm" className={planStatusChipClass(plan.status)}>
      {plan.status}
    </Chip>
  ) : null;

  return (
    <DashboardAccordionSection
      id="plan"
      title="Weekly plan"
      description={
        plan ? `${plan.startDate} → ${plan.endDate}` : "7-day optimized schedule"
      }
      titleExtra={titleExtra}
    >
      {!plan ? (
        <p className="text-default-500 text-sm">No plan generated yet.</p>
      ) : (
        <PlanWeekContent plan={plan} />
      )}
    </DashboardAccordionSection>
  );
}

function PlanWeekContent({ plan }: { plan: PlanDto }) {
  const days = buildWeekDayViews(plan);
  const infeasibleEmpty =
    plan.status === "INFEASIBLE" && plan.schedule.length === 0;

  return (
    <>
      {infeasibleEmpty ? (
        <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
          This plan is infeasible — no workouts could be scheduled. Review validation
          issues below and adjust constraints.
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {days.map(({ date, entry }) => (
          <li
            key={date}
            className={`rounded-xl border px-4 py-3 ${
              entry && isRestEntry(entry)
                ? "border-default-200 bg-default-50"
                : "border-default-200 bg-surface"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-default-700">
                {formatDayLabel(date)}
              </span>
              <span className="text-default-400 text-xs">{date}</span>
            </div>
            {entry ? (
              <div className="mt-2 flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip size="sm" className={sportChipClass(entry.sport)}>
                    {entry.sport}
                  </Chip>
                  <Chip size="sm" variant="secondary">
                    {entry.intensity}
                  </Chip>
                  {entry.isKeyWorkout ? (
                    <Chip size="sm" variant="secondary">
                      Key
                    </Chip>
                  ) : null}
                  <span className="text-default-500 text-sm">
                    {entry.durationMinutes} min
                  </span>
                </div>
                <p className="font-medium">{entry.title}</p>
                <p className="text-default-500 text-sm">{entry.purpose}</p>
              </div>
            ) : (
              <p className="text-default-500 mt-2 text-sm">No workout scheduled</p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
