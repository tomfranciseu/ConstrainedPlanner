import {
  Intensity as PrismaIntensity,
  PlanStatus as PrismaPlanStatus,
  Sport as PrismaSport,
  ValidationSeverity as PrismaValidationSeverity,
} from "@prisma/client";
import { describe, expect, it } from "vitest";

import {
  IntensitySchema,
  PlanningStatusSchema,
  SportSchema,
  ValidationSeveritySchema,
} from "@/lib/contracts/planning";

describe("Prisma enums align with planning contract", () => {
  it("Sport values match SportSchema", () => {
    expect(Object.values(PrismaSport).sort()).toEqual(
      SportSchema.options.sort(),
    );
  });

  it("Intensity values match IntensitySchema", () => {
    expect(Object.values(PrismaIntensity).sort()).toEqual(
      IntensitySchema.options.sort(),
    );
  });

  it("PlanStatus values match PlanningStatusSchema", () => {
    expect(Object.values(PrismaPlanStatus).sort()).toEqual(
      PlanningStatusSchema.options.sort(),
    );
  });

  it("ValidationSeverity values match ValidationSeveritySchema", () => {
    expect(Object.values(PrismaValidationSeverity).sort()).toEqual(
      ValidationSeveritySchema.options.sort(),
    );
  });
});
