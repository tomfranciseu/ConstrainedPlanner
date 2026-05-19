import "server-only";

import type { Prisma } from "@prisma/client";

import type { z } from "zod";

import { CreateSeasonPlanSchema } from "@/lib/contracts/season-plan";

type CreateSeasonPlanInput = z.infer<typeof CreateSeasonPlanSchema>;
import { prisma } from "@/lib/prisma";
import { parseIsoDate } from "@/lib/planning/dates";

import {
  buildPhasesFromTemplate,
  seasonEndDateFromTemplate,
  templatePlanType,
  type SeasonTemplateId,
} from "./phase-templates";
import { validatePhasesCoverSeason } from "./validate-phases";

export async function createSeasonPlan(athleteId: string, input: CreateSeasonPlanInput) {
  const seasonStartDate = input.seasonStartDate;
  let seasonEndDate = input.seasonEndDate;
  let planType = input.planType;

  let phases: ReturnType<typeof buildPhasesFromTemplate>;
  if (input.templateId) {
    const templateId = input.templateId as SeasonTemplateId;
    planType = templatePlanType(templateId);
    seasonEndDate = seasonEndDateFromTemplate(templateId, seasonStartDate);
    phases = buildPhasesFromTemplate(templateId, seasonStartDate);
  } else {
    phases = [
      {
        orderIndex: 0,
        name: "Season",
        phaseKind: "BUILD",
        startDate: seasonStartDate,
        endDate: seasonEndDate,
        volumeMultiplier: 1,
        constraintOverrides: {},
      },
    ];
  }

  validatePhasesCoverSeason(phases, seasonStartDate, seasonEndDate);

  if (input.status === "ACTIVE") {
    await prisma.seasonPlan.updateMany({
      where: { athleteId, status: "ACTIVE" },
      data: { status: "ARCHIVED" },
    });
  }

  const phaseCreates: Prisma.SeasonPhaseCreateWithoutSeasonPlanInput[] = phases.map(
    (phase) => ({
      orderIndex: phase.orderIndex,
      name: phase.name,
      phaseKind: phase.phaseKind,
      startDate: parseIsoDate(phase.startDate),
      endDate: parseIsoDate(phase.endDate),
      volumeMultiplier: phase.volumeMultiplier,
      constraintOverrides: phase.constraintOverrides,
    }),
  );

  return prisma.seasonPlan.create({
    data: {
      athleteId,
      name: input.name,
      planType,
      status: input.status,
      seasonStartDate: parseIsoDate(seasonStartDate),
      seasonEndDate: parseIsoDate(seasonEndDate),
      phases: { create: phaseCreates },
    },
    include: {
      phases: { orderBy: { orderIndex: "asc" } },
      races: true,
      supplements: true,
    },
  });
}
