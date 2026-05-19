import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { SeasonPlanBlueprintSchema } from "@/lib/contracts/season-plan";

const fixturesDir = join(
  __dirname,
  "..",
  "..",
  "..",
  "..",
  "packages",
  "contracts",
  "fixtures",
);

describe("SeasonPlanBlueprintSchema", () => {
  it("validates season-plan.valid.json", () => {
    const fixture = JSON.parse(
      readFileSync(join(fixturesDir, "season-plan.valid.json"), "utf8"),
    );
    const parsed = SeasonPlanBlueprintSchema.parse(fixture);
    expect(parsed.planType).toBe("TRIATHLON");
    expect(parsed.phases.length).toBeGreaterThan(0);
  });
});
