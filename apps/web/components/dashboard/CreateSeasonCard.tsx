"use client";

import { useState } from "react";
import { Button, Input, Label, Spinner, TextField } from "@heroui/react";

import { createSeason, userSafeMessage } from "@/lib/api/client";
import type { SeasonPlanDto } from "@/lib/api/season-types";
import { todayInTimeZone } from "@/lib/dashboard/utils";
import {
  seasonEndDateFromTemplate,
  templatePlanType,
  type SeasonTemplateId,
} from "@/lib/season/phase-templates";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

const TEMPLATES: { id: SeasonTemplateId; label: string }[] = [
  { id: "triathlon-16w", label: "Triathlon — 16 weeks" },
  { id: "running-12w", label: "Running — 12 weeks" },
  { id: "cycling-12w", label: "Cycling — 12 weeks" },
];

type CreateSeasonCardProps = {
  athleteTimezone: string;
  onSeasonCreated: (season: SeasonPlanDto) => void;
};

export function CreateSeasonCard({
  athleteTimezone,
  onSeasonCreated,
}: CreateSeasonCardProps) {
  const [name, setName] = useState("My season");
  const [templateId, setTemplateId] = useState<SeasonTemplateId>("triathlon-16w");
  const [seasonStartDate, setSeasonStartDate] = useState(() =>
    todayInTimeZone(athleteTimezone),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    setLoading(true);
    setError(null);

    const seasonEndDate = seasonEndDateFromTemplate(templateId, seasonStartDate);
    const result = await createSeason({
      name: name.trim(),
      planType: templatePlanType(templateId),
      seasonStartDate,
      seasonEndDate,
      templateId,
      status: "ACTIVE",
    });

    setLoading(false);

    if (!result.ok) {
      setError(userSafeMessage(result.error));
      return;
    }

    onSeasonCreated(result.data);
  }

  return (
    <DashboardAccordionSection
      id="season-create"
      title="Create season"
      description="Template phases, volume curves, and plan type"
    >
      <TextField>
        <Label>Season name</Label>
        <Input value={name} onChange={(event) => setName(event.target.value)} />
      </TextField>

      <div className="flex flex-col gap-1">
        <Label>Template</Label>
        <select
          className="border-default-200 bg-surface text-foreground rounded-lg border px-3 py-2 text-sm"
          value={templateId}
          onChange={(event) => setTemplateId(event.target.value as SeasonTemplateId)}
        >
          {TEMPLATES.map((template) => (
            <option key={template.id} value={template.id}>
              {template.label}
            </option>
          ))}
        </select>
      </div>

      <TextField>
        <Label>Season start date</Label>
        <Input
          type="date"
          value={seasonStartDate}
          onChange={(event) => setSeasonStartDate(event.target.value)}
        />
      </TextField>

      <p className="text-default-500 text-sm">
        End date is computed from the template ({seasonEndDateFromTemplate(templateId, seasonStartDate)}).
        The season is created as <strong>ACTIVE</strong> and archives any other active season.
      </p>

      <Button onPress={handleCreate} isDisabled={loading || !name.trim() || !seasonStartDate}>
        {loading ? (
          <>
            <Spinner size="sm" />
            Creating…
          </>
        ) : (
          "Create season plan"
        )}
      </Button>

      {error ? (
        <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
          {error}
        </p>
      ) : null}
    </DashboardAccordionSection>
  );
}
