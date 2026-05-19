import { addDaysToIsoDate, horizonEndDate, isIsoDateInRange } from "@/lib/planning/dates";
import type { PhaseConstraintOverrides, RacePriority } from "@/lib/contracts/season-plan";

export type SeasonRaceLike = {
  name: string;
  date: string;
  priority: RacePriority;
};

export type RaceModifierResult = {
  overrides: PhaseConstraintOverrides;
  extraForbiddenIds: string[];
};

function scaleMinutes(value: number, factor: number): number {
  return Math.max(0, Math.round(value * factor));
}

function weekIntersectsRaceWindow(
  horizonStartDate: string,
  raceDate: string,
  daysBefore: number,
): boolean {
  const windowStart = addDaysToIsoDate(raceDate, -daysBefore);
  const weekEnd = horizonEndDate(horizonStartDate, 7);
  return (
    isIsoDateInRange(horizonStartDate, windowStart, raceDate) ||
    isIsoDateInRange(weekEnd, windowStart, raceDate) ||
    isIsoDateInRange(raceDate, horizonStartDate, weekEnd)
  );
}

function daysUntilRace(horizonStartDate: string, raceDate: string): number {
  const start = new Date(`${horizonStartDate}T00:00:00.000Z`).getTime();
  const race = new Date(`${raceDate}T00:00:00.000Z`).getTime();
  return Math.round((race - start) / (24 * 60 * 60 * 1000));
}

export function applyRaceModifiers(
  horizonStartDate: string,
  races: SeasonRaceLike[],
  base: PhaseConstraintOverrides,
): RaceModifierResult {
  const overrides: PhaseConstraintOverrides = { ...base };
  const extraForbiddenIds = new Set(base.forbiddenCandidateIds ?? []);

  const applicable = races
    .filter((race) => weekIntersectsRaceWindow(horizonStartDate, race.date, 21))
    .sort((a, b) => {
      const priorityOrder = { A: 0, B: 1, C: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

  for (const race of applicable) {
    const daysUntil = daysUntilRace(horizonStartDate, race.date);

    if (race.priority === "A" && daysUntil >= 0 && daysUntil <= 21) {
      let volumeFactor = 1;
      if (daysUntil <= 7) {
        volumeFactor = 0.65;
        extraForbiddenIds.add("RUN_HARD_60");
        extraForbiddenIds.add("BIKE_HARD_75");
      } else if (daysUntil <= 14) {
        volumeFactor = 0.8;
      } else {
        volumeFactor = 0.9;
      }

      if (overrides.targetWeeklyMinutes !== undefined) {
        overrides.targetWeeklyMinutes = scaleMinutes(overrides.targetWeeklyMinutes, volumeFactor);
      }
      if (overrides.maxWeeklyMinutes !== undefined) {
        overrides.maxWeeklyMinutes = scaleMinutes(overrides.maxWeeklyMinutes, volumeFactor);
      }
      if (overrides.minWeeklyMinutes !== undefined) {
        overrides.minWeeklyMinutes = scaleMinutes(overrides.minWeeklyMinutes, volumeFactor);
      }

      overrides.maxHardSessions = Math.min(overrides.maxHardSessions ?? 2, 1);
    }

    if (race.priority === "B" && daysUntil >= 0 && daysUntil <= 7) {
      const volumeFactor = 0.85;
      if (overrides.targetWeeklyMinutes !== undefined) {
        overrides.targetWeeklyMinutes = scaleMinutes(overrides.targetWeeklyMinutes, volumeFactor);
      }
      overrides.maxHardSessions = Math.min(overrides.maxHardSessions ?? 2, 1);
    }
  }

  return {
    overrides,
    extraForbiddenIds: [...extraForbiddenIds],
  };
}

export function nearestUpcomingRace(
  horizonStartDate: string,
  races: SeasonRaceLike[],
): (SeasonRaceLike & { daysUntil: number }) | undefined {
  const upcoming = races
    .map((race) => ({ ...race, daysUntil: daysUntilRace(horizonStartDate, race.date) }))
    .filter((race) => race.daysUntil >= 0)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  return upcoming[0];
}
