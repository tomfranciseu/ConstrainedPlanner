import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/active-athlete", () => ({
  getActiveAthlete: vi.fn(),
}));

vi.mock("@/lib/intervals/connection", () => ({
  saveIntervalsConnection: vi.fn(),
}));

import { getActiveAthlete } from "@/lib/api/active-athlete";
import { saveIntervalsConnection } from "@/lib/intervals/connection";

import { PUT } from "./route";

describe("PUT /api/intervals/connection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getActiveAthlete).mockResolvedValue({
      id: "athlete_db_1",
      name: "Tom",
      timezone: "Europe/Brussels",
      createdAt: new Date(),
      updatedAt: new Date(),
      constraints: null,
      intervalsConnection: null,
    });
  });

  it("saves api key credentials", async () => {
    vi.mocked(saveIntervalsConnection).mockResolvedValue({
      connected: true,
      externalAthleteId: "i123456",
      authMode: "api_key",
      credentialSource: "database",
      lastSyncAt: null,
    });

    const response = await PUT(
      new Request("http://localhost/api/intervals/connection", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          externalAthleteId: "i123456",
          authMode: "api_key",
          apiKey: "test-key",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(saveIntervalsConnection).toHaveBeenCalledWith({
      athleteId: "athlete_db_1",
      externalAthleteId: "i123456",
      authMode: "api_key",
      secret: "test-key",
    });
  });

  it("rejects missing api key", async () => {
    const response = await PUT(
      new Request("http://localhost/api/intervals/connection", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          externalAthleteId: "i123456",
          authMode: "api_key",
        }),
      }),
    );

    expect(response.status).toBe(422);
    expect(saveIntervalsConnection).not.toHaveBeenCalled();
  });
});
