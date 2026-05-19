import { describe, expect, it } from "vitest";

import {
  SEED_ATHLETE_ID,
  SEED_CONSTRAINTS_ID,
  SEED_INTERVALS_ID,
  SEED_PLAN_ID,
  SEED_PLAN_REQUEST_ID,
} from "@/lib/db/seed-ids";

describe("seed IDs", () => {
  it("uses stable deterministic identifiers", () => {
    expect(SEED_ATHLETE_ID).toMatch(/^clseed/);
    expect(SEED_CONSTRAINTS_ID).toMatch(/^clseed/);
    expect(SEED_INTERVALS_ID).toMatch(/^clseed/);
    expect(SEED_PLAN_ID).toMatch(/^clseed/);
    expect(SEED_PLAN_REQUEST_ID).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });
});
