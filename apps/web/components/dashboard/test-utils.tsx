import type { ReactElement } from "react";
import { render } from "@testing-library/react";

import { DashboardAccordion } from "./DashboardAccordionSection";

const ALL_SECTION_KEYS = [
  "athlete",
  "intervals",
  "activities",
  "constraints",
  "generate",
  "plan",
  "validation",
  "explanation",
  "season-overview",
  "season-create",
  "season-races",
  "season-generate",
  "season-plans",
] as const;

export function renderDashboardSection(
  ui: ReactElement,
  expandedKeys: readonly string[] = ALL_SECTION_KEYS,
) {
  return render(
    <DashboardAccordion defaultExpandedKeys={expandedKeys}>{ui}</DashboardAccordion>,
  );
}
