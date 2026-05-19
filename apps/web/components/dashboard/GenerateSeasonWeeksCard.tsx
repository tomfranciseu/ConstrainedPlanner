"use client";

import { useEffect, useState } from "react";
import { Button, Input, Label, Spinner, TextField } from "@heroui/react";

import { generateSeasonWeeks, userSafeMessage } from "@/lib/api/client";
import type { SeasonPlanDto } from "@/lib/api/season-types";
import { PLAN_GENERATION_SUCCESS_STATUSES } from "@/lib/dashboard/utils";
import type { PlanDto } from "@/lib/planning/plan-dto";
import { defaultWeekStartForSeasonBlueprint } from "@/lib/season/season-week-start";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type GenerateSeasonWeeksCardProps = {
  season: SeasonPlanDto | null;
  onWeeksGenerated: (plans: PlanDto[]) => void;
};

export function GenerateSeasonWeeksCard({
  season,
  onWeeksGenerated,
}: GenerateSeasonWeeksCardProps) {
  const [horizonStartDate, setHorizonStartDate] = useState("");
  const [weeks, setWeeks] = useState("1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!season) {
      setHorizonStartDate("");
      return;
    }
    setHorizonStartDate(defaultWeekStartForSeasonBlueprint(season));
    setError(null);
    setNotice(null);
  }, [season?.id, season?.seasonStartDate, season?.seasonEndDate]);

  if (!season) {
    return (
      <DashboardAccordionSection
        id="season-generate"
        title="Generate from season"
        description="Rolling weekly plans from the blueprint"
      >
        <p className="text-default-500 text-sm">Create a season first.</p>
      </DashboardAccordionSection>
    );
  }

  const seasonId = season.id;

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    setNotice(null);

    const weeksCount = Number.parseInt(weeks, 10);
    const result = await generateSeasonWeeks(seasonId, {
      horizonStartDate,
      weeks: weeksCount,
    });

    setLoading(false);

    if (!result.ok) {
      setError(userSafeMessage(result.error));
      return;
    }

    const plans = result.data;
    const successCount = plans.filter((plan) =>
      PLAN_GENERATION_SUCCESS_STATUSES.has(plan.status),
    ).length;

    setNotice(
      plans.length === 0
        ? "No weeks were generated — pick a start date inside the season window."
        : `Generated ${plans.length} week(s) (${successCount} with schedules). Open a week below to view the full schedule in Short-term.`,
    );

    onWeeksGenerated(plans);
  }

  return (
    <DashboardAccordionSection
      id="season-generate"
      title="Generate from season"
      description="Materialize 1–4 weeks using phase, race, and supplement rules"
    >
      <p className="text-default-500 text-sm">
        Each week uses current activity and wellness data. Phase volume, race tapers, and
        core/mobility windows are applied automatically. Season window:{" "}
        <strong>
          {season.seasonStartDate} → {season.seasonEndDate}
        </strong>
        .
      </p>

      <TextField>
        <Label>Week start date</Label>
        <Input
          type="date"
          min={season.seasonStartDate}
          max={season.seasonEndDate}
          value={horizonStartDate}
          onChange={(event) => setHorizonStartDate(event.target.value)}
        />
      </TextField>

      <div className="flex flex-col gap-1">
        <Label>Weeks to generate</Label>
        <select
          className="border-default-200 bg-surface text-foreground rounded-lg border px-3 py-2 text-sm"
          value={weeks}
          onChange={(event) => setWeeks(event.target.value)}
        >
          {[1, 2, 3, 4].map((count) => (
            <option key={count} value={String(count)}>
              {count} week(s)
            </option>
          ))}
        </select>
      </div>

      <Button onPress={handleGenerate} isDisabled={loading || !horizonStartDate}>
        {loading ? (
          <>
            <Spinner size="sm" />
            Generating…
          </>
        ) : (
          "Generate season weeks"
        )}
      </Button>

      {notice ? (
        <p className="rounded-lg border border-default-200 bg-default-50 px-3 py-2 text-sm">
          {notice}
        </p>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
          {error}
        </p>
      ) : null}
    </DashboardAccordionSection>
  );
}
