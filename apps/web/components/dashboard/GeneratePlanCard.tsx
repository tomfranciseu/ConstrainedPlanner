"use client";

import { useState } from "react";
import { Button, Input, Label, Spinner, TextField } from "@heroui/react";

import { generateWeekPlan, userSafeMessage } from "@/lib/api/client";
import type { PlanDto } from "@/lib/planning/plan-dto";
import {
  PLAN_GENERATION_SUCCESS_STATUSES,
  todayInTimeZone,
} from "@/lib/dashboard/utils";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type GeneratePlanCardProps = {
  athleteTimezone: string;
  onPlanGenerated: (plan: PlanDto) => void;
};

export function GeneratePlanCard({
  athleteTimezone,
  onPlanGenerated,
}: GeneratePlanCardProps) {
  const [horizonStartDate, setHorizonStartDate] = useState(() =>
    todayInTimeZone(athleteTimezone),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    setNotice(null);

    const result = await generateWeekPlan(horizonStartDate);
    setLoading(false);

    if (!result.ok) {
      setError(userSafeMessage(result.error));
      return;
    }

    if (!PLAN_GENERATION_SUCCESS_STATUSES.has(result.data.status)) {
      setNotice(
        `Plan finished with status ${result.data.status}. Review validation for details.`,
      );
    } else if (result.data.status === "INFEASIBLE") {
      setNotice(
        "No feasible schedule was found. Validation details are shown below — adjust constraints and try again.",
      );
    } else {
      setNotice(`Plan generated (${result.data.status}).`);
    }

    onPlanGenerated(result.data);
  }

  return (
    <DashboardAccordionSection
      id="generate"
      title="Generate plan"
      description="Uses your constraints, workout library, and training context"
    >
      <p className="text-default-500 text-sm">
        The planner picks from the built-in swim, bike, and run session library. Constraints
        set limits; objective weights balance volume, sport mix, and variety. If you use
        Docker for the planner, rebuild that container after optimizer updates, then
        generate again.
      </p>
      <TextField>
        <Label>Horizon start date</Label>
        <Input
          type="date"
          value={horizonStartDate}
          onChange={(event) => setHorizonStartDate(event.target.value)}
        />
      </TextField>

      <Button onPress={handleGenerate} isDisabled={loading || !horizonStartDate}>
        {loading ? (
          <>
            <Spinner size="sm" />
            Generating…
          </>
        ) : (
          "Generate 7-day plan"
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
