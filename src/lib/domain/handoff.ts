import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Generates a short-lived human-verifiable handoff code such as "CH-7K49M2".
 */
export function generateHandoffCode(): string {
  const bytes = randomBytes(6);
  let suffix = "";
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `CH-${suffix}`;
}

export function normalizeHandoffCode(code: string): string {
  return code.trim().toUpperCase();
}

export function hashHandoffCode(code: string): string {
  return createHash("sha256").update(normalizeHandoffCode(code)).digest("hex");
}

export function verifyHandoffCode(
  inputCode: string,
  expectedHash: string | null | undefined,
  expiresAt: string | Date | null | undefined,
  now: Date = new Date()
): { valid: boolean; reason?: string } {
  if (!expectedHash) {
    return { valid: false, reason: "No active handoff code has been issued for this gap." };
  }

  if (!expiresAt) {
    return {
      valid: false,
      reason: "Handoff code expiry is missing. Issue a fresh code.",
    };
  }

  const expiry = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (Number.isNaN(expiry.getTime()) || expiry.getTime() <= now.getTime()) {
    return { valid: false, reason: "Handoff code has expired. Issue a fresh code." };
  }

  const candidateHash = hashHandoffCode(inputCode);
  const a = Buffer.from(candidateHash, "hex");
  const b = Buffer.from(expectedHash, "hex");

  if (a.length !== b.length) {
    return { valid: false, reason: "Invalid verification code." };
  }

  if (!timingSafeEqual(a, b)) {
    return { valid: false, reason: "Verification code does not match." };
  }

  return { valid: true };
}
