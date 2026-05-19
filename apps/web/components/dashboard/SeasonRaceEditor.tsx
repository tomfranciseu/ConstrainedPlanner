"use client";

import { useEffect, useState } from "react";
import { Button, Input, Label, Spinner, TextField } from "@heroui/react";

import { replaceSeasonRaces, userSafeMessage } from "@/lib/api/client";
import type { SeasonPlanDto, SeasonRaceDto } from "@/lib/api/season-types";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type SeasonRaceEditorProps = {
  season: SeasonPlanDto | null;
  onSeasonUpdated: (season: SeasonPlanDto) => void;
};

type RaceDraft = {
  name: string;
  date: string;
  priority: "A" | "B" | "C";
};

const emptyDraft = (): RaceDraft => ({
  name: "",
  date: "",
  priority: "B",
});

export function SeasonRaceEditor({ season, onSeasonUpdated }: SeasonRaceEditorProps) {
  const [draft, setDraft] = useState<RaceDraft>(emptyDraft);
  const [localRaces, setLocalRaces] = useState<SeasonRaceDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setLocalRaces(season?.races ?? []);
    setDraft(emptyDraft());
    setError(null);
    setNotice(null);
  }, [season?.id, season?.races]);

  if (!season) {
    return (
      <DashboardAccordionSection
        id="season-races"
        title="Race calendar"
        description="A, B, and C targets"
      >
        <p className="text-default-500 text-sm">Create a season to add races.</p>
      </DashboardAccordionSection>
    );
  }

  const seasonId = season.id;

  function handleAddRace() {
    if (!draft.name.trim() || !draft.date) {
      return;
    }
    setLocalRaces((current) =>
      [...current, { name: draft.name.trim(), date: draft.date, priority: draft.priority }].sort(
        (a, b) => a.date.localeCompare(b.date),
      ),
    );
    setDraft(emptyDraft());
  }

  function handleRemoveRace(index: number) {
    setLocalRaces((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  async function handleSave() {
    setLoading(true);
    setError(null);
    setNotice(null);

    const result = await replaceSeasonRaces(seasonId, {
      races: localRaces.map((race) => ({
        id: race.id,
        name: race.name,
        date: race.date,
        priority: race.priority,
        sportFocus: race.sportFocus,
        notes: race.notes,
      })),
    });

    setLoading(false);

    if (!result.ok) {
      setError(userSafeMessage(result.error));
      return;
    }

    setNotice("Race calendar saved.");
    onSeasonUpdated(result.data);
  }

  return (
    <DashboardAccordionSection
      id="season-races"
      title="Race calendar"
      description="A, B, and C targets with taper rules"
    >
      <div className="flex flex-col gap-3 rounded-xl border border-default-200 bg-default-50 p-4">
        <TextField>
          <Label>Race name</Label>
          <Input
            value={draft.name}
            onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            placeholder="Main triathlon"
          />
        </TextField>

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField>
            <Label>Date</Label>
            <Input
              type="date"
              value={draft.date}
              onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
            />
          </TextField>

          <div className="flex flex-col gap-1">
            <Label>Priority</Label>
            <select
              className="border-default-200 bg-surface text-foreground rounded-lg border px-3 py-2 text-sm"
              value={draft.priority}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  priority: event.target.value as RaceDraft["priority"],
                }))
              }
            >
              <option value="A">A — primary</option>
              <option value="B">B — secondary</option>
              <option value="C">C — tune-up</option>
            </select>
          </div>
        </div>

        <Button variant="secondary" onPress={handleAddRace} isDisabled={!draft.name.trim() || !draft.date}>
          Add to list
        </Button>
      </div>

      {localRaces.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {localRaces.map((race, index) => (
            <li
              key={`${race.date}-${race.name}-${index}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-default-200 px-3 py-2 text-sm"
            >
              <span>
                <strong>{race.priority}</strong> · {race.name} · {race.date}
              </span>
              <Button size="sm" variant="ghost" onPress={() => handleRemoveRace(index)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-default-500 text-sm">No races in the draft list.</p>
      )}

      <Button onPress={handleSave} isDisabled={loading}>
        {loading ? (
          <>
            <Spinner size="sm" />
            Saving…
          </>
        ) : (
          "Save race calendar"
        )}
      </Button>

      {notice ? (
        <p className="rounded-lg border border-default-200 bg-default-50 px-3 py-2 text-sm">
          {notice}
        </p>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
          {error}
        </p>
      ) : null}
    </DashboardAccordionSection>
  );
}
