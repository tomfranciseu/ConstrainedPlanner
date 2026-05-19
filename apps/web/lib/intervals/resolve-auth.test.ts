import { IntervalsAuthMode } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { encryptCredential } from "./credentials";
import { resolveIntervalsAuthHeaders } from "./resolve-auth";

describe("resolveIntervalsAuthHeaders", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.CREDENTIALS_ENCRYPTION_KEY = "test-encryption-key-for-unit-tests";
    delete process.env.INTERVALS_API_KEY;
    delete process.env.INTERVALS_ACCESS_TOKEN;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("uses encrypted database credentials when present", async () => {
    const ref = encryptCredential({ mode: "api_key", secret: "db-secret" });
    const auth = await resolveIntervalsAuthHeaders({
      externalAthleteId: "i123456",
      authMode: IntervalsAuthMode.API_KEY,
      accessTokenRef: ref,
      lastSyncAt: null,
    });

    expect(auth.mode).toBe("api_key");
    const headers = new Headers(auth.headers);
    const encoded = Buffer.from("API_KEY:db-secret").toString("base64");
    expect(headers.get("Authorization")).toBe(`Basic ${encoded}`);
  });

  it("falls back to environment variables when connection has no secret", async () => {
    process.env.INTERVALS_API_KEY = "env-secret";

    const auth = await resolveIntervalsAuthHeaders({
      externalAthleteId: "i123456",
      authMode: IntervalsAuthMode.API_KEY,
      accessTokenRef: "env:INTERVALS_ACCESS_TOKEN",
      lastSyncAt: null,
    });

    const headers = new Headers(auth.headers);
    const encoded = Buffer.from("API_KEY:env-secret").toString("base64");
    expect(headers.get("Authorization")).toBe(`Basic ${encoded}`);
  });
});
