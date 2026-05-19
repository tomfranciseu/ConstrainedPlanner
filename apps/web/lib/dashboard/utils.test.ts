import { describe, expect, it } from "vitest";

import type { ActivityDto } from "@/lib/api/types";
import type { PlanDto } from "@/lib/planning/plan-dto";

import {
  PLAN_GENERATION_SUCCESS_STATUSES,
  buildWeekDayViews,
  summarizeActivities,
} from "./utils";

describe("buildWeekDayViews", () => {
  it("orders days from startDate through endDate", () => {
    const plan: PlanDto = {
      planId: "p1",
      status: "OPTIMAL",
      startDate: "2026-05-19",
      endDate: "2026-05-21",
      objectiveScore: 10,
      schedule: [
        {
          id: "w2",
          date: "2026-05-21",
          candidateId: "RUN_EASY_45",
          sport: "RUN",
          title: "Easy Run",
          durationMinutes: 45,
          intensity: "EASY",
          purpose: "Run",
          isKeyWorkout: false,
        },
        {
          id: "w1",
          date: "2026-05-19",
          candidateId: "REST",
          sport: "REST",
          title: "Rest",
          durationMinutes: 0,
          intensity: "REST",
          purpose: "Recovery",
          isKeyWorkout: false,
        },
      ],
      validation: { feasible: true, hardViolations: [], warnings: [] },
      explanationFacts: [],
    };

    const days = buildWeekDayViews(plan);
    expect(days.map((day) => day.date)).toEqual([
      "2026-05-19",
      "2026-05-20",
      "2026-05-21",
    ]);
    expect(days[0]?.entry?.candidateId).toBe("REST");
    expect(days[1]?.entry).toBeNull();
  });
});

describe("summarizeActivities", () => {
  it("computes totals and sport counts", () => {
    const items: ActivityDto[] = [
      {
        id: "1",
        sport: "RUN",
        startTime: "2026-05-16T07:00:00.000Z",
        localDate: "2026-05-16",
        durationMinutes: 45,
        distanceMeters: null,
        trainingLoad: 50,
        intensity: "EASY",
      },
      {
        id: "2",
        sport: "BIKE",
        startTime: "2026-05-15T07:00:00.000Z",
        localDate: "2026-05-15",
        durationMinutes: 60,
        distanceMeters: null,
        trainingLoad: 70,
        intensity: "EASY",
      },
    ];

    expect(summarizeActivities(items)).toEqual({
      count: 2,
      totalMinutes: 105,
      mostRecentDate: "2026-05-16",
      bySport: { RUN: 1, BIKE: 1 },
    });
  });
});

describe("PLAN_GENERATION_SUCCESS_STATUSES", () => {
  it("treats INFEASIBLE as a successful generation status", () => {
    expect(PLAN_GENERATION_SUCCESS_STATUSES.has("INFEASIBLE")).toBe(true);
    expect(PLAN_GENERATION_SUCCESS_STATUSES.has("ERROR")).toBe(false);
  });
});
