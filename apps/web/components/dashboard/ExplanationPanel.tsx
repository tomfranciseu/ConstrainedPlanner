"use client";

import { useState } from "react";
import { Button, Spinner } from "@heroui/react";

import { explainPlan, userSafeMessage } from "@/lib/api/client";
import type { PlanDto } from "@/lib/planning/plan-dto";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type ExplanationPanelProps = {
  plan: PlanDto | null;
};

export function ExplanationPanel({ plan }: ExplanationPanelProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleExplain() {
    if (!plan) {
      return;
    }

    setLoading(true);
    setError(null);

    const result = await explainPlan(plan.planId);
    setLoading(false);

    if (!result.ok) {
      setError(userSafeMessage(result.error));
      return;
    }

    setMessage(result.data.message);
  }

  return (
    <DashboardAccordionSection
      id="explanation"
      title="Explanation"
      description="Deterministic summary from stored plan facts"
    >
      {!plan ? (
        <p className="text-default-500 text-sm">
          Generate a plan first to request an explanation.
        </p>
      ) : (
        <>
          <Button onPress={handleExplain} isDisabled={loading} variant="secondary">
            {loading ? (
              <>
                <Spinner size="sm" />
                Explaining…
              </>
            ) : (
              "Explain this plan"
            )}
          </Button>

          {message ? (
            <p className="rounded-lg border border-default-200 bg-default-50 px-3 py-3 text-sm leading-relaxed">
              {message}
            </p>
          ) : null}

          {error ? (
            <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
              {error}
            </p>
          ) : null}
        </>
      )}
    </DashboardAccordionSection>
  );
}
