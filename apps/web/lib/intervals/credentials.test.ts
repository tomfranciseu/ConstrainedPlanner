import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  decryptCredential,
  encryptCredential,
  isEncryptedCredentialRef,
} from "./credentials";

describe("intervals credentials", () => {
  beforeEach(() => {
    process.env.CREDENTIALS_ENCRYPTION_KEY = "test-encryption-key-for-unit-tests";
  });

  afterEach(() => {
    delete process.env.CREDENTIALS_ENCRYPTION_KEY;
  });

  it("round-trips encrypted api key credentials", () => {
    const ref = encryptCredential({ mode: "api_key", secret: "secret-key" });
    expect(isEncryptedCredentialRef(ref)).toBe(true);
    expect(decryptCredential(ref)).toEqual({
      mode: "api_key",
      secret: "secret-key",
    });
  });

  it("round-trips encrypted bearer credentials", () => {
    const ref = encryptCredential({ mode: "bearer_token", secret: "bearer-secret" });
    expect(decryptCredential(ref)).toEqual({
      mode: "bearer_token",
      secret: "bearer-secret",
    });
  });
});
