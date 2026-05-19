/** @vitest-environment happy-dom */
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { SeasonPlanDto } from "@/lib/api/season-types";

import { SeasonOverviewCard } from "./SeasonOverviewCard";
import { renderDashboardSection } from "./test-utils";

const sampleSeason: SeasonPlanDto = {
  version: "1.0",
  id: "season_1",
  athleteId: "athlete_1",
  name: "2026 Tri Season",
  planType: "TRIATHLON",
  status: "ACTIVE",
  seasonStartDate: "2026-05-19",
  seasonEndDate: "2026-09-07",
  phases: [
    {
      id: "phase_1",
      orderIndex: 0,
      name: "Base",
      phaseKind: "BASE",
      startDate: "2026-05-19",
      endDate: "2026-06-29",
      volumeMultiplier: 0.9,
      constraintOverrides: {},
    },
  ],
  races: [
    {
      id: "race_1",
      name: "Main Triathlon",
      date: "2026-08-15",
      priority: "A",
    },
  ],
  supplements: [
    {
      id: "supp_1",
      phaseId: null,
      supplementKind: "CORE",
      weekdays: ["MONDAY", "WEDNESDAY"],
      minSessionsPerWeek: 1,
      maxSessionsPerWeek: 2,
    },
  ],
};

describe("SeasonOverviewCard", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders phases, races, and supplements", () => {
    renderDashboardSection(<SeasonOverviewCard season={sampleSeason} />, [
      "season-overview",
    ]);

    expect(screen.getByText("Base")).toBeTruthy();
    expect(screen.getByText("Main Triathlon")).toBeTruthy();
    expect(screen.getByText(/CORE/)).toBeTruthy();
  });

  it("shows empty state without a season", () => {
    renderDashboardSection(<SeasonOverviewCard season={null} />, ["season-overview"]);
    expect(screen.getByText(/no season plan yet/i)).toBeTruthy();
  });
});
