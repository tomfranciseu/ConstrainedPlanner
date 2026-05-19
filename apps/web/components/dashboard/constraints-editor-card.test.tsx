/** @vitest-environment happy-dom */
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  updateConstraints: vi.fn(),
  userSafeMessage: (error: { message: string }) => error.message,
}));

import { updateConstraints } from "@/lib/api/client";
import type { ConstraintsDto } from "@/lib/api/types";

import { ConstraintsEditorCard } from "./ConstraintsEditorCard";
import { renderDashboardSection } from "./test-utils";

const constraints: ConstraintsDto = {
  athleteId: "athlete_db_1",
  targetWeeklyMinutes: 480,
  minWeeklyMinutes: 360,
  maxWeeklyMinutes: 600,
  enforceMinimumVolume: false,
  defaultMaxMinutesPerDay: 120,
  maxHardSessions: 2,
  maxRunSessions: 4,
  maxBikeSessions: 4,
  maxSwimSessions: 3,
  availableDays: ["MONDAY", "TUESDAY", "SATURDAY"],
  swimDays: ["TUESDAY"],
  preferredLongBikeDay: "SATURDAY",
  preferredLongRunDay: "SUNDAY",
  unavailableDates: ["2026-05-20"],
  restDates: [],
};

describe("ConstraintsEditorCard", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("saves updated constraints", async () => {
    vi.mocked(updateConstraints).mockResolvedValue({
      ok: true,
      status: 200,
      data: { ...constraints, targetWeeklyMinutes: 500 },
    });

    renderDashboardSection(
      <ConstraintsEditorCard initialConstraints={constraints} />,
      ["constraints"],
    );

    const targetInput = screen.getByLabelText(/target \(minutes\)/i);
    fireEvent.change(targetInput, { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: /save constraints/i }));

    await waitFor(() => {
      expect(screen.getByText(/Constraints saved/i)).toBeTruthy();
    });

    expect(updateConstraints).toHaveBeenCalledWith(
      expect.objectContaining({ targetWeeklyMinutes: 500 }),
    );
  });

  it("shows all weekdays for swim days with unavailable days disabled", () => {
    renderDashboardSection(
      <ConstraintsEditorCard initialConstraints={constraints} />,
      ["constraints"],
    );

    const swimGroup = screen.getByRole("group", { name: /swim days/i });
    const swimButtons = within(swimGroup).getAllByRole("button");
    expect(swimButtons).toHaveLength(7);

    const friday = within(swimGroup).getByRole("button", { name: /^Friday$/i });
    expect(friday).toHaveProperty("disabled", true);

    const saturday = within(swimGroup).getByRole("button", { name: /^Saturday$/i });
    expect(saturday).toHaveProperty("disabled", false);
    expect(saturday.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(saturday);
    expect(saturday.getAttribute("aria-pressed")).toBe("true");
  });

  it("persists swim day toggles on save", async () => {
    vi.mocked(updateConstraints).mockResolvedValue({
      ok: true,
      status: 200,
      data: { ...constraints, swimDays: ["TUESDAY", "SATURDAY"] },
    });

    renderDashboardSection(
      <ConstraintsEditorCard initialConstraints={constraints} />,
      ["constraints"],
    );

    const swimGroup = screen.getByRole("group", { name: /swim days/i });
    fireEvent.click(within(swimGroup).getByRole("button", { name: /^Saturday$/i }));
    fireEvent.click(screen.getByRole("button", { name: /save constraints/i }));

    await waitFor(() => {
      expect(updateConstraints).toHaveBeenCalledWith(
        expect.objectContaining({ swimDays: ["TUESDAY", "SATURDAY"] }),
      );
    });
  });
});
