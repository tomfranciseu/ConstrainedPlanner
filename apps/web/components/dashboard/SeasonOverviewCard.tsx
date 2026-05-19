import { Chip } from "@heroui/react";

import type { SeasonPlanDto } from "@/lib/api/season-types";
import {
  formatShortDate,
  phaseKindChipClass,
  planTypeLabel,
  racePriorityChipClass,
  seasonStatusChipClass,
} from "@/lib/dashboard/utils";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type SeasonOverviewCardProps = {
  season: SeasonPlanDto | null;
};

export function SeasonOverviewCard({ season }: SeasonOverviewCardProps) {
  const titleExtra = season ? (
    <div className="flex flex-wrap gap-1">
      <Chip size="sm" className={seasonStatusChipClass(season.status)}>
        {season.status}
      </Chip>
      <Chip size="sm" variant="secondary">
        {planTypeLabel(season.planType)}
      </Chip>
    </div>
  ) : null;

  return (
    <DashboardAccordionSection
      id="season-overview"
      title="Season overview"
      description={
        season
          ? `${season.seasonStartDate} → ${season.seasonEndDate}`
          : "Phases, races, and supplements"
      }
      titleExtra={titleExtra}
    >
      {!season ? (
        <p className="text-default-500 text-sm">
          No season plan yet. Create one below to define phases and A/B/C race targets.
        </p>
      ) : (
        <SeasonOverviewContent season={season} />
      )}
    </DashboardAccordionSection>
  );
}

function SeasonOverviewContent({ season }: { season: SeasonPlanDto }) {
  return (
    <div className="flex flex-col gap-6">
      <section>
        <h3 className="text-sm font-semibold text-default-700">Phases</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {season.phases.map((phase) => (
            <li
              key={phase.id ?? `${phase.orderIndex}-${phase.name}`}
              className="rounded-xl border border-default-200 bg-surface px-4 py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{phase.name}</span>
                  <Chip size="sm" className={phaseKindChipClass(phase.phaseKind)}>
                    {phase.phaseKind}
                  </Chip>
                </div>
                <span className="text-default-500 text-xs">
                  {formatShortDate(phase.startDate)} – {formatShortDate(phase.endDate)}
                </span>
              </div>
              <p className="text-default-500 mt-1 text-sm">
                Volume × {phase.volumeMultiplier.toFixed(2)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-default-700">Races</h3>
        {season.races.length === 0 ? (
          <p className="text-default-500 mt-2 text-sm">No races configured.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {season.races.map((race) => (
              <li
                key={race.id ?? `${race.date}-${race.name}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-default-200 px-4 py-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Chip size="sm" className={racePriorityChipClass(race.priority)}>
                    {race.priority}
                  </Chip>
                  <span className="font-medium">{race.name}</span>
                </div>
                <span className="text-default-500 text-sm">{race.date}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="text-sm font-semibold text-default-700">Core / mobility</h3>
        {season.supplements.length === 0 ? (
          <p className="text-default-500 mt-2 text-sm">No supplement schedule.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {season.supplements.map((schedule) => (
              <li
                key={schedule.id ?? schedule.supplementKind}
                className="rounded-xl border border-default-200 px-4 py-3 text-sm"
              >
                <span className="font-medium">{schedule.supplementKind}</span>
                <span className="text-default-500">
                  {" "}
                  · {schedule.minSessionsPerWeek}–{schedule.maxSessionsPerWeek}×/week on{" "}
                  {schedule.weekdays.join(", ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
