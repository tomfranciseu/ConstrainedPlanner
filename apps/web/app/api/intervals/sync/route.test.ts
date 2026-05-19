import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/athlete", () => ({
  getDefaultAthlete: vi.fn(),
}));

vi.mock("@/lib/intervals/sync", () => ({
  syncRecentIntervalsActivities: vi.fn(),
}));

import { getDefaultAthlete } from "@/lib/db/athlete";
import { syncRecentIntervalsActivities } from "@/lib/intervals/sync";

import { POST } from "./route";

describe("POST /api/intervals/sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDefaultAthlete).mockResolvedValue({
      id: "athlete_db_1",
      name: "Tom",
      timezone: "Europe/Brussels",
      createdAt: new Date(),
      updatedAt: new Date(),
      constraints: null,
      intervalsConnection: null,
    });
  });

  it("returns sync counts", async () => {
    vi.mocked(syncRecentIntervalsActivities).mockResolvedValue({
      imported: 2,
      updated: 1,
      skipped: 0,
      lastSyncAt: "2026-05-17T10:00:00.000Z",
    });

    const response = await POST(
      new Request("http://localhost/api/intervals/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ daysBack: 30 }),
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data).toEqual({
      imported: 2,
      updated: 1,
      skipped: 0,
      lastSyncAt: "2026-05-17T10:00:00.000Z",
    });
  });

  it("rejects invalid daysBack", async () => {
    const response = await POST(
      new Request("http://localhost/api/intervals/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ daysBack: 500 }),
      }),
    );

    expect(response.status).toBe(422);
  });
});
