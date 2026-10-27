import { randomBytes } from "node:crypto";
import { hashPassword, verifyPassword } from "@/lib/password";

// Account recovery codes.
//
// The app runs on one computer with no email service, so a forgotten password is reset with a one-time
// recovery code that is shown once (at sign-up, or when you generate a new one in Account). Only a scrypt hash
// of the code is stored, exactly like a password. Using the code replaces it with a new one.
//
// Format: 20 characters from the Crockford base32 alphabet (no I, L, O, U), shown as XXXX-XXXX-XXXX-XXXX-XXXX.
// That is 100 bits of randomness, far beyond guessing even without the rate limits.

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // 32 characters, so one random byte maps evenly (b & 31)
const SHAPE = /^[0-9A-HJKMNP-TV-Z]{20}$/;

export function generateRecoveryCode(): string {
  let raw = "";
  for (const byte of randomBytes(20)) raw += ALPHABET[byte & 31];
  return raw.match(/.{4}/g)!.join("-");
}

/** Accepts what a person types: any case, with or without dashes/spaces. Looks-alike letters are folded (O to 0, I/L to 1). */
export function normalizeRecoveryCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1")
    .replace(/[^0-9A-Z]/g, "");
}

export function hashRecoveryCode(code: string): Promise<string> {
  return hashPassword(normalizeRecoveryCode(code));
}

export async function verifyRecoveryCode(code: string, stored: string): Promise<boolean> {
  if (!stored) return false;
  const normalized = normalizeRecoveryCode(code);
  if (!SHAPE.test(normalized)) return false;
  return verifyPassword(normalized, stored);
}
