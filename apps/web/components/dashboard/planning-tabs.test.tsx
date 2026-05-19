/** @vitest-environment happy-dom */
import React, { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PlanningTabs, type PlanningTabId } from "./PlanningTabs";

function TabsHarness() {
  const [activeTab, setActiveTab] = useState<PlanningTabId>("short-term");
  return (
    <PlanningTabs
      activeTab={activeTab}
      onTabChange={setActiveTab}
      shortTermPanel={<div>Short term content</div>}
      longTermPanel={<div>Long term content</div>}
    />
  );
}

describe("PlanningTabs", () => {
  afterEach(() => {
    cleanup();
  });

  it("switches between short-term and long-term panels", () => {
    render(<TabsHarness />);

    expect(screen.getByText("Short term content")).toBeTruthy();
    expect(screen.queryByText("Long term content")).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: /long-term plan/i }));

    expect(screen.getByText("Long term content")).toBeTruthy();
    expect(screen.queryByText("Short term content")).toBeNull();
  });
});
