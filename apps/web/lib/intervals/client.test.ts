import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildListRecentActivitiesUrl } from "./endpoints";
import { IntervalsApiError, IntervalsConfigError } from "./errors";
import { listRecentActivities } from "./client";
import activityFixture from "./__fixtures__/activity.sample.json";

describe("listRecentActivities", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.INTERVALS_API_KEY = "test-api-key";
    delete process.env.INTERVALS_ACCESS_TOKEN;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [activityFixture],
      }),
    );
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("calls fetch with the expected activities URL and auth header", async () => {
    const activities = await listRecentActivities({
      athleteId: "i123456",
      since: "2026-02-17",
      until: "2026-05-17",
    });

    expect(activities).toHaveLength(1);
    const fetchMock = vi.mocked(fetch);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      buildListRecentActivitiesUrl({
        athleteId: "i123456",
        since: "2026-02-17",
        until: "2026-05-17",
      }),
    );

    const headers = new Headers(init.headers);
    expect(headers.get("Authorization")).toMatch(/^Basic /);
    expect(headers.get("Authorization")).not.toContain("test-api-key");
  });

  it.each([
    [401, "UNAUTHORIZED"],
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [429, "RATE_LIMITED"],
    [500, "SERVER_ERROR"],
  ])("maps HTTP %i to %s", async (status, code) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status,
        text: async () => "error body",
      }),
    );

    await expect(
      listRecentActivities({
        athleteId: "i123456",
        since: "2026-02-17",
      }),
    ).rejects.toMatchObject({
      name: "IntervalsApiError",
      code,
      status,
    });

    const fetchMock = vi.mocked(fetch);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get("Authorization") ?? "").not.toContain("test-api-key");
  });

  it("throws IntervalsConfigError when credentials are missing", async () => {
    delete process.env.INTERVALS_API_KEY;
    delete process.env.INTERVALS_ACCESS_TOKEN;

    await expect(
      listRecentActivities({
        athleteId: "i123456",
        since: "2026-02-17",
      }),
    ).rejects.toBeInstanceOf(IntervalsConfigError);
  });
});
