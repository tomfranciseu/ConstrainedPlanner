import { Chip } from "@heroui/react";

import type { PlanDto } from "@/lib/planning/plan-dto";
import { planStatusChipClass } from "@/lib/dashboard/utils";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type ValidationPanelProps = {
  plan: PlanDto | null;
};

export function ValidationPanel({ plan }: ValidationPanelProps) {
  const validation = plan?.validation;
  const hasIssues =
    validation &&
    (validation.hardViolations.length > 0 || validation.warnings.length > 0);

  return (
    <DashboardAccordionSection
      id="validation"
      title="Validation"
      description="Constraint checks for the generated plan"
      titleExtra={
        plan ? (
          <Chip size="sm" className={planStatusChipClass(plan.status)}>
            {plan.status}
          </Chip>
        ) : null
      }
    >
      {!plan ? (
        <p className="text-default-500 text-sm">Generate a plan to see validation results.</p>
      ) : validation ? (
        <>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-default-500">Feasible</dt>
              <dd className="font-medium">{validation.feasible ? "Yes" : "No"}</dd>
            </div>
            <div>
              <dt className="text-default-500">Objective score</dt>
              <dd className="font-medium">
                {plan.objectiveScore !== null ? plan.objectiveScore : "—"}
              </dd>
            </div>
          </dl>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Hard violations</h3>
            {validation.hardViolations.length === 0 ? (
              <p className="text-default-500 text-sm">No hard constraint violations.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {validation.hardViolations.map((issue) => (
                  <li
                    key={`${issue.code}-${issue.message}`}
                    className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-danger-900">{issue.code}</span>
                    <p className="text-danger-800">{issue.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Warnings</h3>
            {validation.warnings.length === 0 ? (
              <p className="text-default-500 text-sm">No warnings.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {validation.warnings.map((issue) => (
                  <li
                    key={`${issue.code}-${issue.message}`}
                    className="rounded-lg border border-warning-200 bg-warning-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-warning-900">{issue.code}</span>
                    <p className="text-warning-800">{issue.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {!hasIssues && validation.feasible ? (
            <p className="text-default-500 text-sm">Plan satisfies hard constraints.</p>
          ) : null}
        </>
      ) : null}
    </DashboardAccordionSection>
  );
}
