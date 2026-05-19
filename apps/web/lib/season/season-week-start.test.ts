import { describe, expect, it, vi } from "vitest";

import {
  clampWeekStartToSeason,
  defaultWeekStartForSeasonBlueprint,
} from "./season-week-start";

describe("season-week-start", () => {
  it("defaults to first Monday on or after season start when today is before the season", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-18T12:00:00.000Z"));

    const start = defaultWeekStartForSeasonBlueprint({
      seasonStartDate: "2026-05-19",
      seasonEndDate: "2026-09-07",
    });

    expect(start).toBe("2026-05-25");
    vi.useRealTimers();
  });

  it("clamps out-of-range dates to the season default", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-18T12:00:00.000Z"));

    const clamped = clampWeekStartToSeason(
      "2026-05-18",
      "2026-05-19",
      "2026-09-07",
    );

    expect(clamped).toBe("2026-05-25");
    vi.useRealTimers();
  });
});
