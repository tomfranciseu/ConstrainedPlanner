import { describe, expect, it } from "vitest";

import { buildListRecentActivitiesUrl } from "./endpoints";

describe("buildListRecentActivitiesUrl", () => {
  it("builds athlete activities URL with date filters", () => {
    const url = buildListRecentActivitiesUrl({
      baseUrl: "https://intervals.icu/api/v1",
      athleteId: "i123456",
      since: "2026-02-17",
      until: "2026-05-17",
    });

    expect(url).toBe(
      "https://intervals.icu/api/v1/athlete/i123456/activities?oldest=2026-02-17&newest=2026-05-17",
    );
  });
});
