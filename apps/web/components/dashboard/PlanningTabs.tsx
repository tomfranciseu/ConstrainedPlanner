"use client";

import type { ReactNode } from "react";

export type PlanningTabId = "short-term" | "long-term";

type PlanningTabsProps = {
  activeTab: PlanningTabId;
  onTabChange: (tab: PlanningTabId) => void;
  shortTermPanel: ReactNode;
  longTermPanel: ReactNode;
};

const TABS: { id: PlanningTabId; label: string; description: string }[] = [
  {
    id: "short-term",
    label: "Short-term plan",
    description: "Next 7 days",
  },
  {
    id: "long-term",
    label: "Long-term plan",
    description: "Season blueprint",
  },
];

export function PlanningTabs({
  activeTab,
  onTabChange,
  shortTermPanel,
  longTermPanel,
}: PlanningTabsProps) {
  return (
    <div className="flex flex-col gap-4">
      <div
        className="flex rounded-xl border border-default-200 bg-default-50 p-1"
        role="tablist"
        aria-label="Planning horizon"
      >
        {TABS.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onTabChange(tab.id)}
              className={`flex min-w-0 flex-1 flex-col items-start rounded-lg px-3 py-2 text-left transition-colors sm:px-4 ${
                selected
                  ? "bg-surface shadow-sm ring-1 ring-default-200"
                  : "text-default-600 hover:bg-default-100"
              }`}
            >
              <span className="text-sm font-semibold">{tab.label}</span>
              <span className="text-default-500 text-xs">{tab.description}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {activeTab === "short-term" ? shortTermPanel : longTermPanel}
      </div>
    </div>
  );
}
