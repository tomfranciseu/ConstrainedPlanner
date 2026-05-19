import { z } from "zod";

import { WEEKDAYS } from "./weekdays";

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format.");
const weekdaySchema = z.enum(WEEKDAYS);

export const UpdateConstraintsSchema = z
  .object({
    targetWeeklyMinutes: z.number().int().min(60).max(2000),
    minWeeklyMinutes: z.number().int().min(0).max(2000).nullable(),
    maxWeeklyMinutes: z.number().int().min(60).max(3000),
    enforceMinimumVolume: z.boolean(),
    defaultMaxMinutesPerDay: z.number().int().min(15).max(600).nullable(),
    maxHardSessions: z.number().int().min(0).max(14),
    maxRunSessions: z.number().int().min(0).max(14).nullable(),
    maxBikeSessions: z.number().int().min(0).max(14).nullable(),
    maxSwimSessions: z.number().int().min(0).max(14).nullable(),
    availableDays: z.array(weekdaySchema).min(1, "Select at least one available day."),
    swimDays: z.array(weekdaySchema),
    preferredLongBikeDay: weekdaySchema.nullable(),
    preferredLongRunDay: weekdaySchema.nullable(),
    unavailableDates: z.array(isoDateSchema),
    restDates: z.array(isoDateSchema),
  })
  .superRefine((value, ctx) => {
    if (
      value.minWeeklyMinutes !== null &&
      value.minWeeklyMinutes > value.targetWeeklyMinutes
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Minimum weekly volume cannot exceed the target.",
        path: ["minWeeklyMinutes"],
      });
    }

    if (value.targetWeeklyMinutes > value.maxWeeklyMinutes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Target weekly volume cannot exceed the maximum.",
        path: ["targetWeeklyMinutes"],
      });
    }

    for (const day of value.swimDays) {
      if (!value.availableDays.includes(day)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Swim days must also be available training days.",
          path: ["swimDays"],
        });
        break;
      }
    }
  });

export type UpdateConstraintsInput = z.infer<typeof UpdateConstraintsSchema>;

export function parseDateList(value: string): string[] {
  return [...new Set(value.split(/[\n,]+/).map((part) => part.trim()).filter(Boolean))];
}

export function formatDateList(dates: string[]): string {
  return dates.join("\n");
}
