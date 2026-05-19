import { addDaysToIsoDate } from "@/lib/planning/dates";
import type { SeasonPhaseInput } from "@/lib/contracts/season-plan";

export class SeasonPhaseValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SeasonPhaseValidationError";
  }
}

export function validatePhasesCoverSeason(
  phases: SeasonPhaseInput[],
  seasonStartDate: string,
  seasonEndDate: string,
): void {
  if (phases.length === 0) {
    throw new SeasonPhaseValidationError("At least one phase is required.");
  }

  const sorted = [...phases].sort((a, b) => a.orderIndex - b.orderIndex);

  if (sorted[0].startDate !== seasonStartDate) {
    throw new SeasonPhaseValidationError(
      `First phase must start on seasonStartDate (${seasonStartDate}).`,
    );
  }

  if (sorted[sorted.length - 1].endDate !== seasonEndDate) {
    throw new SeasonPhaseValidationError(
      `Last phase must end on seasonEndDate (${seasonEndDate}).`,
    );
  }

  for (let index = 0; index < sorted.length; index += 1) {
    const phase = sorted[index];
    if (phase.startDate > phase.endDate) {
      throw new SeasonPhaseValidationError(`Phase "${phase.name}" has startDate after endDate.`);
    }

    if (index > 0) {
      const previous = sorted[index - 1];
      const expectedStart = addDaysToIsoDate(previous.endDate, 1);
      if (phase.startDate !== expectedStart) {
        throw new SeasonPhaseValidationError(
          `Gap or overlap between "${previous.name}" and "${phase.name}". Expected next start ${expectedStart}.`,
        );
      }
    }
  }
}
