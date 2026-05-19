import type { PlanDto } from "./plan-dto";

type ExplanationFact = {
  code?: string;
  message?: string;
  severity?: string;
  date?: string;
  candidateId?: string;
};

function asExplanationFacts(facts: unknown[]): ExplanationFact[] {
  return facts.filter(
    (fact): fact is ExplanationFact =>
      typeof fact === "object" && fact !== null && !Array.isArray(fact),
  ) as ExplanationFact[];
}

function isRestEntry(entry: PlanDto["schedule"][number]): boolean {
  return (
    entry.sport === "REST" ||
    entry.intensity === "REST" ||
    entry.candidateId === "REST"
  );
}

function totalScheduledMinutes(schedule: PlanDto["schedule"]): number {
  return schedule.reduce((sum, entry) => sum + entry.durationMinutes, 0);
}

function formatViolationSummary(plan: PlanDto): string {
  if (plan.validation.hardViolations.length === 0) {
    return "Review your availability, weekly volume limits, swim days, and rest dates.";
  }

  const messages = plan.validation.hardViolations.map(
    (issue) => `${issue.code}: ${issue.message}`,
  );
  return messages.join(" ");
}

function formatNotableFacts(facts: ExplanationFact[]): string {
  const notable = facts.filter((fact) => fact.code && fact.message);
  if (notable.length === 0) {
    return "";
  }

  const lines = notable.slice(0, 5).map((fact) => `${fact.code}: ${fact.message}`);
  return ` Notable details: ${lines.join(" ")}`;
}

function explainFeasiblePlan(plan: PlanDto): string {
  const trainingEntries = plan.schedule.filter((entry) => !isRestEntry(entry));
  const restDays = plan.schedule.filter(isRestEntry);
  const keyWorkouts = plan.schedule.filter((entry) => entry.isKeyWorkout);
  const totalMinutes = totalScheduledMinutes(trainingEntries);
  const facts = asExplanationFacts(plan.explanationFacts);

  const parts: string[] = [
    `Your weekly plan is feasible (status: ${plan.status}).`,
    `Total scheduled training time is ${totalMinutes} minutes across ${trainingEntries.length} session${
      trainingEntries.length === 1 ? "" : "s"
    }.`,
  ];

  if (restDays.length > 0) {
    const restDates = restDays.map((entry) => entry.date).join(", ");
    parts.push(`Rest or recovery is scheduled on ${restDates}.`);
  }

  if (keyWorkouts.length > 0) {
    const keySummary = keyWorkouts
      .map((entry) => `${entry.date}: ${entry.title}`)
      .join("; ");
    parts.push(`Key workouts: ${keySummary}.`);
  }

  if (plan.objectiveScore !== null) {
    parts.push(`Objective score: ${plan.objectiveScore}.`);
  }

  const factText = formatNotableFacts(facts);
  if (factText) {
    parts.push(factText.trim());
  }

  if (plan.validation.warnings.length > 0) {
    const warningText = plan.validation.warnings
      .map((warning) => warning.message)
      .join(" ");
    parts.push(`Warnings: ${warningText}`);
  }

  return parts.join(" ");
}

function explainInfeasiblePlan(plan: PlanDto): string {
  const facts = asExplanationFacts(plan.explanationFacts);
  const violationSummary = formatViolationSummary(plan);

  const parts: string[] = [
    "No valid weekly schedule could be produced with your current constraints.",
    `Issues: ${violationSummary}`,
    "Try adjusting availability, maximum weekly minutes, swim days, or explicit rest dates, then generate a new plan.",
  ];

  const factText = formatNotableFacts(facts);
  if (factText) {
    parts.push(factText.trim());
  }

  return parts.join(" ");
}

function explainErrorPlan(plan: PlanDto): string {
  const violationSummary =
    plan.validation.hardViolations.length > 0
      ? ` ${formatViolationSummary(plan)}`
      : "";

  return (
    "The planner could not complete scheduling for this request." +
    violationSummary +
    " Try generating the plan again or adjusting your constraints."
  ).trim();
}

export function explainStoredPlan(plan: PlanDto): string {
  if (plan.status === "INFEASIBLE") {
    return explainInfeasiblePlan(plan);
  }

  if (plan.status === "ERROR") {
    return explainErrorPlan(plan);
  }

  return explainFeasiblePlan(plan);
}
