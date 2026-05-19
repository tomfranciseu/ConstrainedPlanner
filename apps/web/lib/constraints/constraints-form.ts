import type { ConstraintsDto, UpdateConstraintsDto } from "@/lib/api/types";

import { formatDateList, parseDateList } from "./constraints-schema";
import type { Weekday } from "./weekdays";
import { WEEKDAYS } from "./weekdays";

export type ConstraintsFormState = {
  targetWeeklyMinutes: string;
  minWeeklyMinutes: string;
  maxWeeklyMinutes: string;
  enforceMinimumVolume: boolean;
  defaultMaxMinutesPerDay: string;
  maxHardSessions: string;
  maxRunSessions: string;
  maxBikeSessions: string;
  maxSwimSessions: string;
  availableDays: Weekday[];
  swimDays: Weekday[];
  preferredLongBikeDay: Weekday | "";
  preferredLongRunDay: Weekday | "";
  unavailableDatesText: string;
  restDatesText: string;
};

function optionalInt(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  return Number.parseInt(trimmed, 10);
}

function requiredInt(value: string): number {
  return Number.parseInt(value.trim(), 10);
}

function normalizeSwimDays(availableDays: Weekday[], swimDays: Weekday[]): Weekday[] {
  const available = new Set(availableDays);
  return swimDays.filter((day) => available.has(day));
}

export function constraintsDtoToFormState(constraints: ConstraintsDto): ConstraintsFormState {
  const availableDays = constraints.availableDays.filter((day): day is Weekday =>
    WEEKDAYS.includes(day as Weekday),
  );
  const swimDays = normalizeSwimDays(
    availableDays,
    constraints.swimDays.filter((day): day is Weekday => WEEKDAYS.includes(day as Weekday)),
  );

  return {
    targetWeeklyMinutes: String(constraints.targetWeeklyMinutes),
    minWeeklyMinutes:
      constraints.minWeeklyMinutes === null ? "" : String(constraints.minWeeklyMinutes),
    maxWeeklyMinutes: String(constraints.maxWeeklyMinutes),
    enforceMinimumVolume: constraints.enforceMinimumVolume,
    defaultMaxMinutesPerDay:
      constraints.defaultMaxMinutesPerDay === null
        ? ""
        : String(constraints.defaultMaxMinutesPerDay),
    maxHardSessions: String(constraints.maxHardSessions),
    maxRunSessions:
      constraints.maxRunSessions === null ? "" : String(constraints.maxRunSessions),
    maxBikeSessions:
      constraints.maxBikeSessions === null ? "" : String(constraints.maxBikeSessions),
    maxSwimSessions:
      constraints.maxSwimSessions === null ? "" : String(constraints.maxSwimSessions),
    availableDays,
    swimDays,
    preferredLongBikeDay: (constraints.preferredLongBikeDay as Weekday | null) ?? "",
    preferredLongRunDay: (constraints.preferredLongRunDay as Weekday | null) ?? "",
    unavailableDatesText: formatDateList(constraints.unavailableDates),
    restDatesText: formatDateList(constraints.restDates),
  };
}

export function constraintsFormStateToUpdateDto(
  form: ConstraintsFormState,
): UpdateConstraintsDto {
  return {
    targetWeeklyMinutes: requiredInt(form.targetWeeklyMinutes),
    minWeeklyMinutes: optionalInt(form.minWeeklyMinutes),
    maxWeeklyMinutes: requiredInt(form.maxWeeklyMinutes),
    enforceMinimumVolume: form.enforceMinimumVolume,
    defaultMaxMinutesPerDay: optionalInt(form.defaultMaxMinutesPerDay),
    maxHardSessions: requiredInt(form.maxHardSessions),
    maxRunSessions: optionalInt(form.maxRunSessions),
    maxBikeSessions: optionalInt(form.maxBikeSessions),
    maxSwimSessions: optionalInt(form.maxSwimSessions),
    availableDays: form.availableDays,
    swimDays: normalizeSwimDays(form.availableDays, form.swimDays),
    preferredLongBikeDay: form.preferredLongBikeDay || null,
    preferredLongRunDay: form.preferredLongRunDay || null,
    unavailableDates: parseDateList(form.unavailableDatesText),
    restDates: parseDateList(form.restDatesText),
  };
}
