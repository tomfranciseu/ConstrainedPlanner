import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import { IntervalsConfigError } from "./errors";
import type { IntervalsAuthMode } from "./auth";

const PREFIX = "enc:v1:";
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

export interface StoredIntervalsCredential {
  mode: IntervalsAuthMode;
  secret: string;
}

export function isEncryptedCredentialRef(ref: string | null | undefined): boolean {
  return Boolean(ref?.startsWith(PREFIX));
}

export function isEnvCredentialRef(ref: string | null | undefined): boolean {
  return Boolean(ref?.startsWith("env:"));
}

export function parseEnvCredentialRef(ref: string): string {
  const variable = ref.slice("env:".length).trim();
  if (!variable) {
    throw new IntervalsConfigError("Invalid env credential reference on Intervals connection.");
  }
  return variable;
}

function getEncryptionKey(): Buffer {
  const raw =
    process.env.CREDENTIALS_ENCRYPTION_KEY?.trim() ??
    process.env.PLANNER_API_SECRET?.trim();

  if (!raw) {
    throw new IntervalsConfigError(
      "CREDENTIALS_ENCRYPTION_KEY (or PLANNER_API_SECRET) is required to store Intervals credentials.",
    );
  }

  return createHash("sha256").update(raw, "utf8").digest();
}

export function encryptCredential(payload: StoredIntervalsCredential): string {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const plaintext = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const packed = Buffer.concat([iv, tag, encrypted]).toString("base64url");
  return `${PREFIX}${packed}`;
}

export function decryptCredential(ref: string): StoredIntervalsCredential {
  if (!ref.startsWith(PREFIX)) {
    throw new IntervalsConfigError("Stored Intervals credential is not encrypted.");
  }

  const packed = Buffer.from(ref.slice(PREFIX.length), "base64url");
  if (packed.length < IV_LENGTH + 16 + 1) {
    throw new IntervalsConfigError("Stored Intervals credential is corrupted.");
  }

  const iv = packed.subarray(0, IV_LENGTH);
  const tag = packed.subarray(IV_LENGTH, IV_LENGTH + 16);
  const ciphertext = packed.subarray(IV_LENGTH + 16);
  const key = getEncryptionKey();
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");

  const parsed = JSON.parse(plaintext) as StoredIntervalsCredential;
  if (
    (parsed.mode !== "api_key" && parsed.mode !== "bearer_token") ||
    typeof parsed.secret !== "string" ||
    !parsed.secret.trim()
  ) {
    throw new IntervalsConfigError("Stored Intervals credential is invalid.");
  }

  return {
    mode: parsed.mode,
    secret: parsed.secret.trim(),
  };
}
