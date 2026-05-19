"use client";

import { useState } from "react";
import { Button, Input, Label, Spinner, TextField } from "@heroui/react";

import { updateConstraints, userSafeMessage } from "@/lib/api/client";
import type { ConstraintsDto } from "@/lib/api/types";
import {
  constraintsDtoToFormState,
  constraintsFormStateToUpdateDto,
  type ConstraintsFormState,
} from "@/lib/constraints/constraints-form";
import { formatWeekdayLabel, WEEKDAYS, type Weekday } from "@/lib/constraints/weekdays";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type ConstraintsEditorCardProps = {
  initialConstraints: ConstraintsDto | null;
  onConstraintsSaved?: (constraints: ConstraintsDto) => void;
};

function toggleWeekday(days: Weekday[], day: Weekday): Weekday[] {
  return days.includes(day) ? days.filter((value) => value !== day) : [...days, day];
}

function weekdayToggleClassName(isSelected: boolean, isAllowed: boolean): string {
  if (!isAllowed) {
    return "cursor-not-allowed border-default-200 bg-default-100 text-default-400 opacity-60";
  }
  if (isSelected) {
    return "border-success-500 bg-success-50 text-success-900 hover:border-success-600";
  }
  return "border-default-200 bg-surface text-default-700 hover:border-default-400";
}

function WeekdayToggleGroup({
  label,
  description,
  selected,
  onChange,
  allowedDays,
  hintWhenAllDisabled,
}: {
  label: string;
  description?: string;
  selected: Weekday[];
  onChange: (days: Weekday[]) => void;
  allowedDays?: Weekday[];
  hintWhenAllDisabled?: string;
}) {
  const hasAllowedDay = !allowedDays || allowedDays.length > 0;

  return (
    <fieldset className="flex flex-col gap-2">
      <Label>{label}</Label>
      {description ? <p className="text-default-500 text-xs">{description}</p> : null}
      {!hasAllowedDay && hintWhenAllDisabled ? (
        <p className="text-default-500 text-sm">{hintWhenAllDisabled}</p>
      ) : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {WEEKDAYS.map((day) => {
          const isAllowed = !allowedDays || allowedDays.includes(day);
          const isSelected = isAllowed && selected.includes(day);
          return (
            <button
              key={day}
              type="button"
              disabled={!isAllowed}
              aria-pressed={isSelected}
              onClick={() => {
                if (!isAllowed) {
                  return;
                }
                onChange(toggleWeekday(selected, day));
              }}
              className={`inline-flex min-w-[5.5rem] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors ${weekdayToggleClassName(isSelected, isAllowed)}`}
            >
              {isSelected ? (
                <span aria-hidden className="font-semibold text-success-600">
                  ✓
                </span>
              ) : null}
              {formatWeekdayLabel(day)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  placeholder?: string;
}) {
  return (
    <TextField>
      <Label>{label}</Label>
      <Input
        type="number"
        value={value}
        min={min}
        max={max}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </TextField>
  );
}

function WeekdaySelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Weekday | "";
  onChange: (value: Weekday | "") => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label>{label}</Label>
      <select
        className="border-default-200 bg-surface text-foreground rounded-lg border px-3 py-2 text-sm"
        value={value}
        onChange={(event) => onChange(event.target.value as Weekday | "")}
      >
        <option value="">None</option>
        {WEEKDAYS.map((day) => (
          <option key={day} value={day}>
            {formatWeekdayLabel(day)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ConstraintsEditorCard({
  initialConstraints,
  onConstraintsSaved,
}: ConstraintsEditorCardProps) {
  const [form, setForm] = useState<ConstraintsFormState | null>(() =>
    initialConstraints ? constraintsDtoToFormState(initialConstraints) : null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function updateForm(patch: Partial<ConstraintsFormState>) {
    setForm((current) => (current ? { ...current, ...patch } : current));
  }

  function handleAvailableDaysChange(availableDays: Weekday[]) {
    setForm((current) => {
      if (!current) {
        return current;
      }
      const swimDays = current.swimDays.filter((day) => availableDays.includes(day));
      return { ...current, availableDays, swimDays };
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!form) {
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);

    const result = await updateConstraints(constraintsFormStateToUpdateDto(form));
    setSaving(false);

    if (!result.ok) {
      setError(userSafeMessage(result.error));
      return;
    }

    setForm(constraintsDtoToFormState(result.data));
    setNotice("Constraints saved.");
    onConstraintsSaved?.(result.data);
  }

  return (
    <DashboardAccordionSection
      id="constraints"
      title="Constraints"
      description="Training limits and schedule rules for the planner"
    >
      {!form ? (
        <p className="text-default-500 text-sm">
          No constraints configured. Run the database seed to create the MVP athlete constraints.
        </p>
      ) : (
        <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
          <section className="flex flex-col gap-4">
            <h3 className="text-sm font-semibold">Weekly volume</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label="Target (minutes)"
                value={form.targetWeeklyMinutes}
                onChange={(value) => updateForm({ targetWeeklyMinutes: value })}
                min={60}
                max={2000}
              />
              <NumberField
                label="Maximum (minutes)"
                value={form.maxWeeklyMinutes}
                onChange={(value) => updateForm({ maxWeeklyMinutes: value })}
                min={60}
                max={3000}
              />
              <NumberField
                label="Minimum (minutes, optional)"
                value={form.minWeeklyMinutes}
                onChange={(value) => updateForm({ minWeeklyMinutes: value })}
                min={0}
                max={2000}
                placeholder="Leave empty to disable"
              />
              <NumberField
                label="Max minutes per day (optional)"
                value={form.defaultMaxMinutesPerDay}
                onChange={(value) => updateForm({ defaultMaxMinutesPerDay: value })}
                min={15}
                max={600}
                placeholder="e.g. 120"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.enforceMinimumVolume}
                onChange={(event) =>
                  updateForm({ enforceMinimumVolume: event.target.checked })
                }
                className="size-4 rounded border-default-300"
              />
              Enforce minimum weekly volume
            </label>
          </section>

          <section className="flex flex-col gap-4">
            <h3 className="text-sm font-semibold">Session limits</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label="Max hard sessions"
                value={form.maxHardSessions}
                onChange={(value) => updateForm({ maxHardSessions: value })}
                min={0}
                max={14}
              />
              <NumberField
                label="Max run sessions (optional)"
                value={form.maxRunSessions}
                onChange={(value) => updateForm({ maxRunSessions: value })}
                min={0}
                max={14}
              />
              <NumberField
                label="Max bike sessions (optional)"
                value={form.maxBikeSessions}
                onChange={(value) => updateForm({ maxBikeSessions: value })}
                min={0}
                max={14}
              />
              <NumberField
                label="Max swim sessions (optional)"
                value={form.maxSwimSessions}
                onChange={(value) => updateForm({ maxSwimSessions: value })}
                min={0}
                max={14}
              />
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <h3 className="text-sm font-semibold">Weekly schedule</h3>
            <WeekdayToggleGroup
              label="Available training days"
              description="Green with a tick = training allowed that day."
              selected={form.availableDays}
              onChange={handleAvailableDaysChange}
            />
            <WeekdayToggleGroup
              label="Swim days"
              description="Green with a tick = swim allowed that day. Grey = not an available training day."
              selected={form.swimDays}
              onChange={(swimDays) => updateForm({ swimDays })}
              allowedDays={form.availableDays}
              hintWhenAllDisabled="Select at least one available training day above."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <WeekdaySelect
                label="Preferred long bike day"
                value={form.preferredLongBikeDay}
                onChange={(preferredLongBikeDay) => updateForm({ preferredLongBikeDay })}
              />
              <WeekdaySelect
                label="Preferred long run day"
                value={form.preferredLongRunDay}
                onChange={(preferredLongRunDay) => updateForm({ preferredLongRunDay })}
              />
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <h3 className="text-sm font-semibold">Blocked dates</h3>
            <p className="text-default-500 text-xs">
              One date per line in <span className="font-mono">YYYY-MM-DD</span> format.
            </p>
            <TextField>
              <Label>Unavailable dates</Label>
              <textarea
                className="border-default-200 bg-surface text-foreground min-h-24 w-full rounded-lg border px-3 py-2 text-sm"
                value={form.unavailableDatesText}
                onChange={(event) => updateForm({ unavailableDatesText: event.target.value })}
                placeholder="2026-05-20"
              />
            </TextField>
            <TextField>
              <Label>Rest dates</Label>
              <textarea
                className="border-default-200 bg-surface text-foreground min-h-24 w-full rounded-lg border px-3 py-2 text-sm"
                value={form.restDatesText}
                onChange={(event) => updateForm({ restDatesText: event.target.value })}
                placeholder="2026-05-21"
              />
            </TextField>
          </section>

          <Button type="submit" isDisabled={saving}>
            {saving ? (
              <>
                <Spinner size="sm" />
                Saving…
              </>
            ) : (
              "Save constraints"
            )}
          </Button>

          {notice ? (
            <p className="rounded-lg border border-success-200 bg-success-50 px-3 py-2 text-sm text-success-900">
              {notice}
            </p>
          ) : null}

          {error ? (
            <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
              {error}
            </p>
          ) : null}
        </form>
      )}
    </DashboardAccordionSection>
  );
}
