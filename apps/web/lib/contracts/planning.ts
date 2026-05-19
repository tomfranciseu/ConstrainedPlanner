import { z } from "zod";

export const CONTRACT_VERSION = "1.1" as const;

export const PlanningStatusSchema = z.enum([
  "OPTIMAL",
  "FEASIBLE",
  "INFEASIBLE",
  "ERROR",
]);
export const SportSchema = z.enum([
  "SWIM",
  "BIKE",
  "RUN",
  "STRENGTH",
  "REST",
  "OTHER",
]);
export const IntensitySchema = z.enum([
  "REST",
  "EASY",
  "MODERATE",
  "HARD",
  "RACE_SPECIFIC",
]);
export const ValidationSeveritySchema = z.enum(["INFO", "WARNING", "ERROR"]);
export const WeekdaySchema = z.enum([
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
]);

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date YYYY-MM-DD");

const AthleteContextSchema = z.object({
  id: z.string().min(1),
  timezone: z.string().min(1),
});

const HorizonSchema = z.object({
  startDate: isoDateSchema,
  days: z.literal(7),
});

const PlanningConstraintsSchema = z.object({
  availableDays: z.array(WeekdaySchema),
  unavailableDates: z.array(isoDateSchema),
  restDates: z.array(isoDateSchema),
  swimDays: z.array(WeekdaySchema),
  targetWeeklyMinutes: z.number().int().nonnegative(),
  minWeeklyMinutes: z.number().int().nonnegative(),
  maxWeeklyMinutes: z.number().int().nonnegative(),
  enforceMinimumVolume: z.boolean(),
  defaultMaxMinutesPerDay: z.number().int().nonnegative(),
  maxMinutesPerDate: z.record(isoDateSchema, z.number().int().nonnegative()),
  maxHardSessions: z.number().int().nonnegative(),
  maxRunSessions: z.number().int().nonnegative(),
  maxBikeSessions: z.number().int().nonnegative(),
  maxSwimSessions: z.number().int().nonnegative(),
  preferredLongBikeDay: WeekdaySchema.optional(),
  preferredLongRunDay: WeekdaySchema.optional(),
  forbiddenCandidateIds: z.array(z.string().min(1)),
  maxStrengthSessions: z.number().int().nonnegative().default(2),
  strengthDays: z.array(WeekdaySchema).default([]),
  requiredStrengthSessionsMin: z.number().int().nonnegative().default(0),
});

export const WorkoutCandidateSchema = z.object({
  id: z.string().min(1),
  sport: SportSchema,
  title: z.string().min(1),
  durationMinutes: z.number().int().nonnegative(),
  intensity: IntensitySchema,
  purpose: z.string(),
  tags: z.array(z.string()),
  isKeyWorkout: z.boolean(),
  isLongWorkout: z.boolean(),
  allowedWeekdays: z.array(WeekdaySchema).nullable(),
});

const RecentTrainingItemSchema = z.object({
  sport: SportSchema,
  date: isoDateSchema,
  durationMinutes: z.number().int().nonnegative(),
  intensity: IntensitySchema,
  trainingLoad: z.number().nonnegative(),
});

const RecentLoadSchema = z.object({
  runMinutes7d: z.number().int().nonnegative(),
  bikeMinutes7d: z.number().int().nonnegative(),
  swimMinutes7d: z.number().int().nonnegative(),
  totalMinutes7d: z.number().int().nonnegative(),
});

const WellnessItemSchema = z.object({
  date: isoDateSchema,
  fatigueScore: z.number(),
  sorenessScore: z.number(),
  sleepHours: z.number().nonnegative(),
  hrv: z.number().nullable(),
});

const SeasonWeekContextSchema = z.object({
  seasonPlanId: z.string().min(1),
  phaseId: z.string().min(1),
  phaseName: z.string().min(1),
  weekIndexInPhase: z.number().int().nonnegative(),
  nearestRace: z
    .object({
      name: z.string().min(1),
      date: isoDateSchema,
      priority: z.enum(["A", "B", "C"]),
      daysUntil: z.number().int(),
    })
    .optional(),
});

const PlanningContextSchema = z.object({
  recentTraining: z.array(RecentTrainingItemSchema),
  recentLoad: RecentLoadSchema,
  wellness: z.array(WellnessItemSchema),
  season: SeasonWeekContextSchema.optional(),
});

const ObjectiveWeightsSchema = z.object({
  volumeCloseness: z.number().optional(),
  sportDistribution: z.number().optional(),
  preferredLongWorkoutDays: z.number().optional(),
  loadSmoothing: z.number().optional(),
  fatigueAvoidance: z.number().optional(),
  variety: z.number().optional(),
});

function validateRestCandidate(
  candidates: z.infer<typeof WorkoutCandidateSchema>[],
  ctx: z.RefinementCtx,
): void {
  const ids = candidates.map((candidate) => candidate.id);
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Candidate IDs must be unique",
      path: ["candidates"],
    });
  }

  const hasRestCandidate = candidates.some(
    (candidate) =>
      candidate.sport === "REST" &&
      candidate.intensity === "REST" &&
      candidate.durationMinutes === 0,
  );

  if (!hasRestCandidate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        "candidates must include a REST candidate with sport REST, intensity REST, and durationMinutes 0",
      path: ["candidates"],
    });
  }

  for (const [index, candidate] of candidates.entries()) {
    if (candidate.sport === "REST" && candidate.intensity !== "REST") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "REST sport candidates must use intensity REST",
        path: ["candidates", index, "intensity"],
      });
    }
    if (candidate.sport === "REST" && candidate.durationMinutes !== 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "REST sport candidates must have durationMinutes 0",
        path: ["candidates", index, "durationMinutes"],
      });
    }
  }
}

export const PlanningRequestSchema = z
  .object({
    version: z.literal(CONTRACT_VERSION),
    requestId: z.string().uuid(),
    athlete: AthleteContextSchema,
    horizon: HorizonSchema,
    constraints: PlanningConstraintsSchema,
    candidates: z.array(WorkoutCandidateSchema).min(1),
    context: PlanningContextSchema,
    objectiveWeights: ObjectiveWeightsSchema.optional(),
  })
  .superRefine((value, ctx) => {
    validateRestCandidate(value.candidates, ctx);
  });

const ValidationIssueSchema = z.object({
  code: z.string().min(1),
  severity: ValidationSeveritySchema,
  message: z.string().min(1),
  dates: z.array(isoDateSchema).optional(),
  candidateId: z.string().min(1).nullish(),
  values: z.record(z.unknown()).nullish(),
});

const SoftScoreSchema = z.object({
  code: z.string().min(1),
  weight: z.number(),
  penalty: z.number(),
  contribution: z.number(),
});

const PlanningValidationSchema = z.object({
  feasible: z.boolean(),
  hardViolations: z.array(ValidationIssueSchema),
  warnings: z.array(ValidationIssueSchema),
  softScores: z.array(SoftScoreSchema),
});

export const ScheduledWorkoutSchema = z.object({
  date: isoDateSchema,
  candidateId: z.string().min(1),
  sport: SportSchema,
  title: z.string().min(1),
  durationMinutes: z.number().int().nonnegative(),
  intensity: IntensitySchema,
  purpose: z.string(),
  isKeyWorkout: z.boolean(),
});

const ExplanationFactSchema = z.object({
  code: z.string().min(1),
  severity: ValidationSeveritySchema,
  message: z.string().min(1),
  date: isoDateSchema.nullish(),
  candidateId: z.string().min(1).nullish(),
  values: z.record(z.unknown()).nullish(),
});

const SolverMetaSchema = z.object({
  rawStatus: z.string().min(1),
  solveTimeMs: z.number().int().nonnegative(),
  objectiveValue: z.number().nullable(),
  selectedCandidateIds: z.array(z.string().min(1)),
});

function validatePlanningResponseStatus(
  value: {
    status: z.infer<typeof PlanningStatusSchema>;
    schedule: z.infer<typeof ScheduledWorkoutSchema>[];
    validation: z.infer<typeof PlanningValidationSchema>;
    objectiveScore: number | null;
  },
  ctx: z.RefinementCtx,
): void {
  const successStatuses = value.status === "OPTIMAL" || value.status === "FEASIBLE";
  const failureStatuses =
    value.status === "INFEASIBLE" || value.status === "ERROR";

  if (successStatuses) {
    if (!value.validation.feasible) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "validation.feasible must be true for OPTIMAL and FEASIBLE",
        path: ["validation", "feasible"],
      });
    }
    if (value.objectiveScore === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "objectiveScore must be a number for OPTIMAL and FEASIBLE",
        path: ["objectiveScore"],
      });
    }
  }

  if (failureStatuses) {
    if (value.validation.feasible) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "validation.feasible must be false for INFEASIBLE and ERROR",
        path: ["validation", "feasible"],
      });
    }
    if (value.objectiveScore !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "objectiveScore must be null for INFEASIBLE and ERROR",
        path: ["objectiveScore"],
      });
    }
    if (value.schedule.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "schedule must be empty for INFEASIBLE and ERROR",
        path: ["schedule"],
      });
    }
  }
}

export const PlanningResponseSchema = z
  .object({
    version: z.literal(CONTRACT_VERSION),
    requestId: z.string().uuid(),
    status: PlanningStatusSchema,
    schedule: z.array(ScheduledWorkoutSchema),
    validation: PlanningValidationSchema,
    objectiveScore: z.number().nullable(),
    explanationFacts: z.array(ExplanationFactSchema),
    solverMeta: SolverMetaSchema,
  })
  .superRefine((value, ctx) => {
    validatePlanningResponseStatus(value, ctx);
  });

export type PlanningStatus = z.infer<typeof PlanningStatusSchema>;
export type Sport = z.infer<typeof SportSchema>;
export type Intensity = z.infer<typeof IntensitySchema>;
export type ValidationSeverity = z.infer<typeof ValidationSeveritySchema>;
export type Weekday = z.infer<typeof WeekdaySchema>;
export type WorkoutCandidate = z.infer<typeof WorkoutCandidateSchema>;
export type PlanningRequest = z.infer<typeof PlanningRequestSchema>;
export type PlanningResponse = z.infer<typeof PlanningResponseSchema>;
