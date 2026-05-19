import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  PlanningRequestSchema,
  PlanningResponseSchema,
} from "@/lib/contracts/planning";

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

function loadFixture<T>(filename: string): T {
  return JSON.parse(readFileSync(join(fixturesDir, filename), "utf8")) as T;
}

describe("PlanningRequestSchema", () => {
  it("validates planning-request.valid.json", () => {
    const fixture = loadFixture("planning-request.valid.json");
    expect(PlanningRequestSchema.parse(fixture)).toMatchObject({
      version: "1.1",
      requestId: fixture.requestId,
    });
  });

  it("validates planning-request.v1.1-strength.json", () => {
    const fixture = loadFixture("planning-request.v1.1-strength.json");
    const parsed = PlanningRequestSchema.parse(fixture);
    expect(parsed.constraints.maxStrengthSessions).toBe(2);
    expect(parsed.constraints.requiredStrengthSessionsMin).toBe(1);
    expect(parsed.context.season?.phaseName).toBeDefined();
  });

  it("rejects duplicate candidate IDs", () => {
    const fixture = loadFixture<Record<string, unknown>>(
      "planning-request.valid.json",
    );
    const candidates = fixture.candidates as Array<Record<string, unknown>>;
    const duplicate = structuredClone(fixture);
    duplicate.candidates = [
      candidates[0],
      { ...candidates[0], title: "Duplicate Run" },
    ];

    expect(() => PlanningRequestSchema.parse(duplicate)).toThrow(
      /unique/i,
    );
  });

  it("rejects missing REST candidate", () => {
    const fixture = loadFixture<Record<string, unknown>>(
      "planning-request.valid.json",
    );
    const withoutRest = structuredClone(fixture);
    withoutRest.candidates = (
      fixture.candidates as Array<Record<string, unknown>>
    ).filter((candidate) => candidate.sport !== "REST");

    expect(() => PlanningRequestSchema.parse(withoutRest)).toThrow(/REST/i);
  });
});

describe("PlanningResponseSchema", () => {
  it.each([
    "planning-response.optimal.json",
    "planning-response.feasible.json",
    "planning-response.infeasible.json",
    "planning-response.error.json",
  ])("validates %s", (filename) => {
    const fixture = loadFixture(filename);
    expect(PlanningResponseSchema.parse(fixture).status).toBe(fixture.status);
  });

  it("rejects lowercase status", () => {
    const fixture = loadFixture<Record<string, unknown>>(
      "planning-response.optimal.json",
    );
    const invalid = { ...fixture, status: "optimal" };

    expect(() => PlanningResponseSchema.parse(invalid)).toThrow();
  });

  it("rejects INFEASIBLE with non-empty schedule", () => {
    const fixture = loadFixture<Record<string, unknown>>(
      "planning-response.infeasible.json",
    );
    const invalid = {
      ...fixture,
      schedule: [
        {
          date: "2026-05-19",
          candidateId: "RUN_EASY_45",
          sport: "RUN",
          title: "Easy Run",
          durationMinutes: 45,
          intensity: "EASY",
          purpose: "Aerobic maintenance",
          isKeyWorkout: false,
        },
      ],
    };

    expect(() => PlanningResponseSchema.parse(invalid)).toThrow(/empty/i);
  });

  it("accepts explanation facts with null optional fields from the planner", () => {
    const fixture = loadFixture<Record<string, unknown>>(
      "planning-response.optimal.json",
    );
    const withNullOptionals = {
      ...fixture,
      explanationFacts: [
        {
          code: "VOLUME_BELOW_TARGET",
          severity: "INFO",
          message: "Scheduled volume is below the weekly target.",
          date: null,
          candidateId: null,
          values: null,
        },
      ],
    };

    expect(PlanningResponseSchema.parse(withNullOptionals).explanationFacts).toHaveLength(1);
  });

  it("rejects OPTIMAL with null objectiveScore", () => {
    const fixture = loadFixture<Record<string, unknown>>(
      "planning-response.optimal.json",
    );
    const invalid = { ...fixture, objectiveScore: null };

    expect(() => PlanningResponseSchema.parse(invalid)).toThrow(
      /objectiveScore/i,
    );
  });
});
