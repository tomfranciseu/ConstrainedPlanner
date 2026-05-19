"use client";

import type { PlanDto } from "@/lib/planning/plan-dto";

import { DashboardAccordion } from "./DashboardAccordionSection";
import { ExplanationPanel } from "./ExplanationPanel";
import { GeneratePlanCard } from "./GeneratePlanCard";
import { PlanWeekView } from "./PlanWeekView";
import { ValidationPanel } from "./ValidationPanel";

type ShortTermPlanTabProps = {
  athleteTimezone: string;
  plan: PlanDto | null;
  onPlanGenerated: (plan: PlanDto) => void;
};

export function ShortTermPlanTab({
  athleteTimezone,
  plan,
  onPlanGenerated,
}: ShortTermPlanTabProps) {
  const planExpandedKeys = plan
    ? (["generate", "plan", "validation", "explanation"] as const)
    : (["generate"] as const);

  return (
    <DashboardAccordion defaultExpandedKeys={planExpandedKeys}>
      <GeneratePlanCard
        athleteTimezone={athleteTimezone}
        onPlanGenerated={onPlanGenerated}
      />
      <PlanWeekView plan={plan} />
      <ValidationPanel plan={plan} />
      <ExplanationPanel plan={plan} />
    </DashboardAccordion>
  );
}
