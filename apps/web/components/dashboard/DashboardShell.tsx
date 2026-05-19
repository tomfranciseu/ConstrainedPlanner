"use client";

import { useCallback, useMemo, useState } from "react";

import { getActivities } from "@/lib/api/client";
import type { DashboardInitialData } from "@/lib/api/server-load";
import type { ActivitiesListDto, ConstraintsDto, IntervalsStatusDto } from "@/lib/api/types";
import type { SeasonPlanDto } from "@/lib/api/season-types";
import type { PlanDto } from "@/lib/planning/plan-dto";

import { ActivitySummaryCard } from "./ActivitySummaryCard";
import { AthleteCard } from "./AthleteCard";
import { ConstraintsEditorCard } from "./ConstraintsEditorCard";
import { DashboardAccordion } from "./DashboardAccordionSection";
import { IntervalsStatusCard } from "./IntervalsStatusCard";
import { LongTermPlanTab } from "./LongTermPlanTab";
import { PlanningTabs, type PlanningTabId } from "./PlanningTabs";
import { ShortTermPlanTab } from "./ShortTermPlanTab";

type DashboardShellProps = {
  initialData: DashboardInitialData;
};

export function DashboardShell({ initialData }: DashboardShellProps) {
  const [plan, setPlan] = useState<PlanDto | null>(initialData.latestPlan);
  const [activities, setActivities] = useState<ActivitiesListDto | null>(
    initialData.activities,
  );
  const [intervalsStatus] = useState<IntervalsStatusDto | null>(
    initialData.intervalsStatus,
  );
  const [constraints, setConstraints] = useState<ConstraintsDto | null>(
    initialData.constraints,
  );
  const [seasons, setSeasons] = useState<SeasonPlanDto[]>(initialData.seasons);
  const [activeSeason, setActiveSeason] = useState<SeasonPlanDto | null>(
    initialData.activeSeason,
  );
  const [planningTab, setPlanningTab] = useState<PlanningTabId>("short-term");

  const refreshActivities = useCallback(async () => {
    const result = await getActivities(10);
    if (result.ok) {
      setActivities(result.data);
    }
  }, []);

  const athleteTimezone = initialData.athlete?.timezone ?? "UTC";

  const setupExpandedKeys = useMemo(
    () => ["intervals", "constraints"] as const,
    [],
  );

  const handlePlanSelect = useCallback((selected: PlanDto) => {
    setPlan(selected);
    setPlanningTab("short-term");
  }, []);

  const handleLongTermPlanGenerated = useCallback((selected: PlanDto) => {
    setPlan(selected);
  }, []);

  const handleSeasonsChange = useCallback(
    (nextSeasons: SeasonPlanDto[], nextActive: SeasonPlanDto | null) => {
      setSeasons(nextSeasons);
      setActiveSeason(nextActive);
    },
    [],
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-default-200 bg-surface px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            ConstrainedPlanner
          </h1>
          <p className="text-default-500 mt-1 max-w-2xl text-sm">
            Constraint-based training planning — sync activities, shape your season
            blueprint, and generate optimized weekly schedules.
          </p>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-8 lg:grid-cols-2">
        <DashboardAccordion defaultExpandedKeys={setupExpandedKeys}>
          <AthleteCard athlete={initialData.athlete} />
          <IntervalsStatusCard
            initialStatus={intervalsStatus}
            onSyncComplete={refreshActivities}
          />
          <ActivitySummaryCard activities={activities} />
          <ConstraintsEditorCard
            initialConstraints={constraints}
            onConstraintsSaved={setConstraints}
          />
        </DashboardAccordion>

        <PlanningTabs
          activeTab={planningTab}
          onTabChange={setPlanningTab}
          shortTermPanel={
            <ShortTermPlanTab
              athleteTimezone={athleteTimezone}
              plan={plan}
              onPlanGenerated={setPlan}
            />
          }
          longTermPanel={
            <LongTermPlanTab
              athleteTimezone={athleteTimezone}
              seasons={seasons}
              activeSeason={activeSeason}
              onSeasonsChange={handleSeasonsChange}
              onPlanGenerated={handleLongTermPlanGenerated}
              onPlanSelect={handlePlanSelect}
            />
          }
        />
      </main>
    </div>
  );
}
