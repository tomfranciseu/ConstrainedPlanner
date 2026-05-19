import { addDaysToIsoDate } from "@/lib/planning/dates";
import type { SeasonPhaseInput, SeasonPlanType } from "@/lib/contracts/season-plan";

export type SeasonTemplateId = "triathlon-16w" | "running-12w" | "cycling-12w";

type TemplatePhaseSpec = {
  name: string;
  phaseKind: SeasonPhaseInput["phaseKind"];
  weekCount: number;
  volumeMultiplier: number;
  constraintOverrides?: SeasonPhaseInput["constraintOverrides"];
};

const TEMPLATES: Record<SeasonTemplateId, { planType: SeasonPlanType; phases: TemplatePhaseSpec[] }> =
  {
    "triathlon-16w": {
      planType: "TRIATHLON",
      phases: [
        { name: "Base 1", phaseKind: "BASE", weekCount: 4, volumeMultiplier: 0.85 },
        { name: "Base 2", phaseKind: "BASE", weekCount: 4, volumeMultiplier: 0.95 },
        { name: "Build", phaseKind: "BUILD", weekCount: 4, volumeMultiplier: 1.05 },
        { name: "Peak", phaseKind: "PEAK", weekCount: 2, volumeMultiplier: 1.1 },
        { name: "Taper", phaseKind: "TAPER", weekCount: 2, volumeMultiplier: 0.85 },
      ],
    },
    "running-12w": {
      planType: "RUNNING",
      phases: [
        { name: "Base", phaseKind: "BASE", weekCount: 4, volumeMultiplier: 0.9 },
        { name: "Build", phaseKind: "BUILD", weekCount: 4, volumeMultiplier: 1.05 },
        { name: "Peak", phaseKind: "PEAK", weekCount: 2, volumeMultiplier: 1.08 },
        { name: "Taper", phaseKind: "TAPER", weekCount: 2, volumeMultiplier: 0.8 },
      ],
    },
    "cycling-12w": {
      planType: "CYCLING",
      phases: [
        { name: "Base", phaseKind: "BASE", weekCount: 4, volumeMultiplier: 0.9 },
        { name: "Build", phaseKind: "BUILD", weekCount: 4, volumeMultiplier: 1.05 },
        { name: "Peak", phaseKind: "PEAK", weekCount: 2, volumeMultiplier: 1.08 },
        { name: "Taper", phaseKind: "TAPER", weekCount: 2, volumeMultiplier: 0.8 },
      ],
    },
  };

export function buildPhasesFromTemplate(
  templateId: SeasonTemplateId,
  seasonStartDate: string,
): SeasonPhaseInput[] {
  const template = TEMPLATES[templateId];
  const phases: SeasonPhaseInput[] = [];
  let cursor = seasonStartDate;

  template.phases.forEach((spec, orderIndex) => {
    const endDate = addDaysToIsoDate(cursor, spec.weekCount * 7 - 1);
    phases.push({
      orderIndex,
      name: spec.name,
      phaseKind: spec.phaseKind,
      startDate: cursor,
      endDate,
      volumeMultiplier: spec.volumeMultiplier,
      constraintOverrides: spec.constraintOverrides ?? {},
    });
    cursor = addDaysToIsoDate(endDate, 1);
  });

  return phases;
}

export function templatePlanType(templateId: SeasonTemplateId): SeasonPlanType {
  return TEMPLATES[templateId].planType;
}

export function seasonEndDateFromTemplate(
  templateId: SeasonTemplateId,
  seasonStartDate: string,
): string {
  const phases = buildPhasesFromTemplate(templateId, seasonStartDate);
  return phases[phases.length - 1]?.endDate ?? seasonStartDate;
}
