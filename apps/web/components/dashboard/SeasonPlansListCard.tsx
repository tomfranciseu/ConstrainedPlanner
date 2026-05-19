"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Label } from "@heroui/react";

import { getSeasonPlans } from "@/lib/api/client";
import type { SeasonPlanDto } from "@/lib/api/season-types";
import { planStatusChipClass } from "@/lib/dashboard/utils";
import type { PlanDto } from "@/lib/planning/plan-dto";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type SeasonPlansListCardProps = {
  season: SeasonPlanDto | null;
  seasons: SeasonPlanDto[];
  onSeasonSelect: (season: SeasonPlanDto) => void;
  onPlanSelect: (plan: PlanDto) => void;
  refreshToken?: number;
};

export function SeasonPlansListCard({
  season,
  seasons,
  onSeasonSelect,
  onPlanSelect,
  refreshToken = 0,
}: SeasonPlansListCardProps) {
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [loading, setLoading] = useState(false);

  const loadPlans = useCallback(async () => {
    if (!season) {
      setPlans([]);
      return;
    }
    setLoading(true);
    const result = await getSeasonPlans(season.id);
    setLoading(false);
    if (result.ok) {
      setPlans(result.data);
    }
  }, [season]);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans, refreshToken]);

  return (
    <DashboardAccordionSection
      id="season-plans"
      title="Generated season weeks"
      description="Previously materialized weekly plans"
    >
      {seasons.length > 1 ? (
        <div className="flex flex-col gap-1">
          <Label>Season</Label>
          <select
            className="border-default-200 bg-surface text-foreground rounded-lg border px-3 py-2 text-sm"
            value={season?.id ?? ""}
            onChange={(event) => {
              const selected = seasons.find((item) => item.id === event.target.value);
              if (selected) {
                onSeasonSelect(selected);
              }
            }}
          >
            {seasons.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.status})
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {!season ? (
        <p className="text-default-500 text-sm">No season selected.</p>
      ) : loading ? (
        <p className="text-default-500 text-sm">Loading season plans…</p>
      ) : plans.length === 0 ? (
        <p className="text-default-500 text-sm">
          No weeks generated for this season yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {plans.map((plan) => (
            <li key={plan.planId}>
              <Button
                variant="secondary"
                className="h-auto w-full justify-between px-4 py-3"
                onPress={() => onPlanSelect(plan)}
              >
                <span className="text-left">
                  <span className="block font-medium">
                    {plan.startDate} → {plan.endDate}
                  </span>
                  <span className="text-default-500 text-xs">
                    {plan.schedule.length} sessions · score {plan.objectiveScore ?? "—"}
                  </span>
                </span>
                <span className={`rounded-full px-2 py-0.5 text-xs ${planStatusChipClass(plan.status)}`}>
                  {plan.status}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </DashboardAccordionSection>
  );
}
