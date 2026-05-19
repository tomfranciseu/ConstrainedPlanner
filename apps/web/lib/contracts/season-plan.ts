import { z } from "zod";

import { WeekdaySchema } from "@/lib/contracts/planning";

export const SEASON_CONTRACT_VERSION = "1.0" as const;

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date YYYY-MM-DD");

export const SeasonPlanTypeSchema = z.enum(["TRIATHLON", "RUNNING", "CYCLING"]);
export const SeasonPlanStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);
export const SeasonPhaseKindSchema = z.enum([
  "BASE",
  "BUILD",
  "PEAK",
  "TAPER",
  "RECOVERY",
  "CUSTOM",
]);
export const RacePrioritySchema = z.enum(["A", "B", "C"]);
export const SupplementKindSchema = z.enum(["CORE", "MOBILITY", "STRENGTH"]);

/** Mirrors weekly PlanningConstraints fields that phases may override. */
export const PhaseConstraintOverridesSchema = z
  .object({
    targetWeeklyMinutes: z.number().int().nonnegative().optional(),
    minWeeklyMinutes: z.number().int().nonnegative().optional(),
    maxWeeklyMinutes: z.number().int().nonnegative().optional(),
    enforceMinimumVolume: z.boolean().optional(),
    defaultMaxMinutesPerDay: z.number().int().nonnegative().optional(),
    maxMinutesPerDate: z.record(isoDateSchema, z.number().int().nonnegative()).optional(),
    maxHardSessions: z.number().int().nonnegative().optional(),
    maxRunSessions: z.number().int().nonnegative().optional(),
    maxBikeSessions: z.number().int().nonnegative().optional(),
    maxSwimSessions: z.number().int().nonnegative().optional(),
    maxStrengthSessions: z.number().int().nonnegative().optional(),
    strengthDays: z.array(WeekdaySchema).optional(),
    requiredStrengthSessionsMin: z.number().int().nonnegative().optional(),
    preferredLongBikeDay: WeekdaySchema.optional(),
    preferredLongRunDay: WeekdaySchema.optional(),
    forbiddenCandidateIds: z.array(z.string().min(1)).optional(),
    swimDays: z.array(WeekdaySchema).optional(),
    objectiveWeights: z.record(z.number()).optional(),
  })
  .strict();

export const SeasonPhaseInputSchema = z.object({
  id: z.string().min(1).optional(),
  orderIndex: z.number().int().nonnegative(),
  name: z.string().min(1),
  phaseKind: SeasonPhaseKindSchema,
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  volumeMultiplier: z.number().positive().max(2).default(1),
  constraintOverrides: PhaseConstraintOverridesSchema.default({}),
});

export const SeasonRaceInputSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().min(1),
  date: isoDateSchema,
  priority: RacePrioritySchema,
  sportFocus: SeasonPlanTypeSchema.optional(),
  notes: z.string().optional(),
});

export const SupplementScheduleInputSchema = z.object({
  id: z.string().min(1).optional(),
  phaseId: z.string().min(1).nullable().optional(),
  supplementKind: SupplementKindSchema,
  weekdays: z.array(WeekdaySchema).min(1),
  minSessionsPerWeek: z.number().int().nonnegative(),
  maxSessionsPerWeek: z.number().int().nonnegative(),
});

export const SeasonPlanBlueprintSchema = z.object({
  version: z.literal(SEASON_CONTRACT_VERSION),
  id: z.string().min(1),
  athleteId: z.string().min(1),
  name: z.string().min(1),
  planType: SeasonPlanTypeSchema,
  status: SeasonPlanStatusSchema,
  seasonStartDate: isoDateSchema,
  seasonEndDate: isoDateSchema,
  phases: z.array(SeasonPhaseInputSchema).min(1),
  races: z.array(SeasonRaceInputSchema),
  supplements: z.array(SupplementScheduleInputSchema),
});

export const CreateSeasonPlanSchema = z.object({
  name: z.string().min(1),
  planType: SeasonPlanTypeSchema,
  seasonStartDate: isoDateSchema,
  seasonEndDate: isoDateSchema,
  templateId: z.enum(["triathlon-16w", "running-12w", "cycling-12w"]).optional(),
  status: SeasonPlanStatusSchema.default("DRAFT"),
});

export const UpdateSeasonPlanSchema = z.object({
  name: z.string().min(1).optional(),
  planType: SeasonPlanTypeSchema.optional(),
  seasonStartDate: isoDateSchema.optional(),
  seasonEndDate: isoDateSchema.optional(),
  status: SeasonPlanStatusSchema.optional(),
});

export const ReplaceSeasonPhasesSchema = z.object({
  phases: z.array(SeasonPhaseInputSchema).min(1),
});

export const ReplaceSeasonRacesSchema = z.object({
  races: z.array(SeasonRaceInputSchema),
});

export const ReplaceSeasonSupplementsSchema = z.object({
  supplements: z.array(SupplementScheduleInputSchema),
});

export const GenerateSeasonWeeksSchema = z.object({
  horizonStartDate: isoDateSchema.optional(),
  weeks: z.number().int().min(1).max(4).default(1),
});

export type SeasonPlanType = z.infer<typeof SeasonPlanTypeSchema>;
export type SeasonPlanStatus = z.infer<typeof SeasonPlanStatusSchema>;
export type SeasonPhaseKind = z.infer<typeof SeasonPhaseKindSchema>;
export type RacePriority = z.infer<typeof RacePrioritySchema>;
export type SupplementKind = z.infer<typeof SupplementKindSchema>;
export type PhaseConstraintOverrides = z.infer<typeof PhaseConstraintOverridesSchema>;
export type SeasonPhaseInput = z.infer<typeof SeasonPhaseInputSchema>;
export type SeasonRaceInput = z.infer<typeof SeasonRaceInputSchema>;
export type SupplementScheduleInput = z.infer<typeof SupplementScheduleInputSchema>;
export type SeasonPlanBlueprint = z.infer<typeof SeasonPlanBlueprintSchema>;
