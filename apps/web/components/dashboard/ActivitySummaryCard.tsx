import { Chip } from "@heroui/react";

import type { ActivitiesListDto } from "@/lib/api/types";
import { summarizeActivities } from "@/lib/dashboard/utils";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type ActivitySummaryCardProps = {
  activities: ActivitiesListDto | null;
};

export function ActivitySummaryCard({ activities }: ActivitySummaryCardProps) {
  const items = activities?.items ?? [];
  const summary = summarizeActivities(items);

  return (
    <DashboardAccordionSection
      id="activities"
      title="Recent activities"
      description={`Last ${items.length || 0} imported sessions`}
    >
      {items.length === 0 ? (
        <p className="text-default-500 text-sm">
          No activities imported yet. Sync Intervals.icu to load recent training.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Chip size="sm" variant="secondary">
              {summary.count} sessions
            </Chip>
            <Chip size="sm" variant="secondary">
              {summary.totalMinutes} min total
            </Chip>
            {summary.mostRecentDate ? (
              <Chip size="sm" variant="tertiary">
                Latest: {summary.mostRecentDate}
              </Chip>
            ) : null}
          </div>
          <hr className="border-default-200 w-full" />
          <ul className="flex flex-col gap-1 text-sm">
            {Object.entries(summary.bySport).map(([sport, count]) => (
              <li key={sport} className="flex justify-between gap-4">
                <span className="text-default-600">{sport}</span>
                <span className="font-medium">{count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardAccordionSection>
  );
}
