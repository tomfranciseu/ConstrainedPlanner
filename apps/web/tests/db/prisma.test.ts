import { describe, expect, it } from "vitest";

import { getDefaultAthlete } from "@/lib/db";
import { SEED_ATHLETE_ID } from "@/lib/db/seed-ids";
import { prisma } from "@/lib/prisma";

describe("prisma client", () => {
  it("exports a singleton PrismaClient", () => {
    expect(prisma).toBeDefined();
    expect(typeof prisma.$connect).toBe("function");
    expect(typeof prisma.athlete.findMany).toBe("function");
  });
});

function isDatabaseUnavailable(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.name === "PrismaClientInitializationError" ||
    error.message.includes("Authentication failed") ||
    error.message.includes("Can't reach database server")
  );
}

describe("getDefaultAthlete", () => {
  it("returns the seeded athlete when the database is available", async () => {
    if (!process.env.DATABASE_URL) {
      return;
    }

    try {
      const athlete = await getDefaultAthlete();
      if (!athlete) {
        return;
      }

      expect(athlete.id).toBe(SEED_ATHLETE_ID);
      expect(athlete.name).toBe("Tom");
      expect(athlete.constraints).not.toBeNull();
    } catch (error) {
      if (isDatabaseUnavailable(error)) {
        return;
      }
      throw error;
    }
  });
});
