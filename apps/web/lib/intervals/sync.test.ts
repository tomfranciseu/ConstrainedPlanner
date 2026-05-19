import { beforeEach, describe, expect, it, vi } from "vitest";

import activityFixture from "./__fixtures__/activity.sample.json";

const prismaMock = vi.hoisted(() => ({
  athlete: {
    findUnique: vi.fn(),
  },
  trainingActivity: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
  },
  intervalsConnection: {
    updateMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("./client", () => ({
  listRecentActivities: vi.fn(),
}));

import { listRecentActivities } from "./client";
import { syncRecentIntervalsActivities } from "./sync";

describe("syncRecentIntervalsActivities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.INTERVALS_API_KEY = "test-api-key";
    process.env.INTERVALS_ATHLETE_ID = "i123456";

    prismaMock.athlete.findUnique.mockResolvedValue({
      id: "athlete_db_1",
      intervalsConnection: { externalAthleteId: "i123456" },
    });

    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof prismaMock) => Promise<void>) => {
        await callback(prismaMock);
      },
    );

    vi.mocked(listRecentActivities).mockResolvedValue([
      activityFixture,
      {
        id: "bad-activity",
      },
    ]);
  });

  it("upserts activities and returns import counts", async () => {
    prismaMock.trainingActivity.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "existing" });

    const result = await syncRecentIntervalsActivities({
      athleteId: "athlete_db_1",
      daysBack: 30,
    });

    expect(result.imported).toBe(1);
    expect(result.updated).toBe(0);
    expect(result.skipped).toBe(1);
    expect(prismaMock.trainingActivity.upsert).toHaveBeenCalledTimes(1);
    expect(prismaMock.intervalsConnection.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          lastSyncStatus: "SUCCESS",
        }),
      }),
    );
  });

  it("counts updates on second sync", async () => {
    prismaMock.trainingActivity.findUnique.mockResolvedValue({ id: "existing" });

    const result = await syncRecentIntervalsActivities({
      athleteId: "athlete_db_1",
    });

    expect(result.imported).toBe(0);
    expect(result.updated).toBe(1);
    expect(result.skipped).toBe(1);
  });

  it("marks sync failed when API call fails", async () => {
    vi.mocked(listRecentActivities).mockRejectedValue(
      new Error("network down"),
    );

    await expect(
      syncRecentIntervalsActivities({ athleteId: "athlete_db_1" }),
    ).rejects.toThrow("network down");

    expect(prismaMock.intervalsConnection.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          lastSyncStatus: "FAILED",
        }),
      }),
    );
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});
