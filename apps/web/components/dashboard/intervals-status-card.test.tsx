/** @vitest-environment happy-dom */

import React from "react";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { beforeEach, describe, expect, it, vi } from "vitest";



vi.mock("@/lib/api/client", () => ({

  syncIntervals: vi.fn(),

  getIntervalsStatus: vi.fn(),

  saveIntervalsConnection: vi.fn(),

  userSafeMessage: (error: { message: string }) => error.message,

}));



import {

  getIntervalsStatus,

  saveIntervalsConnection,

  syncIntervals,

} from "@/lib/api/client";



import { IntervalsStatusCard } from "./IntervalsStatusCard";
import { renderDashboardSection } from "./test-utils";



describe("IntervalsStatusCard", () => {

  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });



  it("saves credentials and shows success message", async () => {

    vi.mocked(saveIntervalsConnection).mockResolvedValue({

      ok: true,

      status: 200,

      data: {

        connected: true,

        externalAthleteId: "i123456",

        authMode: "api_key",

        credentialSource: "database",

        lastSyncAt: null,

      },

    });



    renderDashboardSection(

      <IntervalsStatusCard

        initialStatus={{

          connected: false,

          lastSyncAt: null,

          externalAthleteId: null,

          authMode: null,

          credentialSource: null,

        }}

      />,

      ["intervals"],

    );



    fireEvent.change(screen.getByLabelText(/athlete id/i), {

      target: { value: "i123456" },

    });

    fireEvent.change(screen.getByLabelText(/api key/i), {

      target: { value: "secret-key" },

    });

    fireEvent.click(screen.getByRole("button", { name: /save credentials/i }));



    await waitFor(() => {

      expect(

        screen.getByText(/Credentials saved and verified with Intervals.icu/i),

      ).toBeTruthy();

    });



    expect(saveIntervalsConnection).toHaveBeenCalledWith({

      externalAthleteId: "i123456",

      authMode: "api_key",

      apiKey: "secret-key",

    });

  });



  it("shows sync result after successful sync", async () => {

    vi.mocked(syncIntervals).mockResolvedValue({

      ok: true,

      status: 200,

      data: {

        imported: 2,

        updated: 1,

        skipped: 0,

        lastSyncAt: "2026-05-17T10:00:00.000Z",

      },

    });

    vi.mocked(getIntervalsStatus).mockResolvedValue({

      ok: true,

      status: 200,

      data: {

        connected: true,

        lastSyncAt: "2026-05-17T10:00:00.000Z",

        externalAthleteId: "i123456",

        authMode: "api_key",

        credentialSource: "database",

      },

    });



    renderDashboardSection(

      <IntervalsStatusCard

        initialStatus={{

          connected: true,

          lastSyncAt: null,

          externalAthleteId: "i123456",

          authMode: "api_key",

          credentialSource: "database",

        }}

      />,

      ["intervals"],

    );



    fireEvent.click(screen.getByTestId("intervals-sync-button"));



    await waitFor(() => {

      expect(screen.getByText(/Imported 2, updated 1, skipped 0/i)).toBeTruthy();

    });

    expect(syncIntervals).toHaveBeenCalledWith(90);

  });

});

