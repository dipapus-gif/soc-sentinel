import { randomBytes, createHash } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { authTokens } from "@/db/schema";

// One-time tokens used in e-mail links: "confirm your address" and "reset your password".
// The raw token (what goes in the link) is 256 bits of randomness, never stored. Only its
// SHA-256 hash is kept, so a copy of the database does not hand out working links, exactly
// like a password hash does not hand out passwords. Looking a token up by its hash is an exact
// match in the database, not a byte-by-byte comparison in this process, so there is no timing
// side-channel to guard against here (unlike comparing a typed password or recovery code).

export type TokenPurpose = "verify_email" | "reset_password";

const TTL_MS: Record<TokenPurpose, number> = {
  verify_email: 24 * 60 * 60 * 1000, // 24 hours
  reset_password: 60 * 60 * 1000, // 1 hour
};

function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/**
 * Creates a one-time token for this user/purpose and returns the RAW token to put in the e-mail link.
 * Any earlier, unused token for the same user and purpose is discarded first, so only the most recent
 * link works.
 */
export async function createAuthToken(userId: number, purpose: TokenPurpose): Promise<string> {
  await db.delete(authTokens).where(and(eq(authTokens.userId, userId), eq(authTokens.purpose, purpose)));
  const raw = randomBytes(32).toString("base64url");
  await db.insert(authTokens).values({
    userId,
    purpose,
    tokenHash: hashToken(raw),
    expiresAt: new Date(Date.now() + TTL_MS[purpose]),
  });
  return raw;
}

/**
 * Verifies and consumes (deletes) a token. Returns the user id on success, or null if the token is
 * missing, already used, for a different purpose, or expired. A token can only ever be used once.
 */
export async function consumeAuthToken(raw: string, purpose: TokenPurpose): Promise<number | null> {
  if (!raw || raw.length > 200) return null;
  const [row] = await db.select().from(authTokens).where(eq(authTokens.tokenHash, hashToken(raw)));
  if (!row) return null;
  await db.delete(authTokens).where(eq(authTokens.id, row.id));
  if (row.purpose !== purpose) return null;
  if (row.expiresAt.getTime() < Date.now()) return null;
  return row.userId;
}

/** Housekeeping: drop long-expired tokens. Cheap and safe to call occasionally (same pattern as rate limits). */
export async function pruneExpiredTokens(): Promise<void> {
  await db.delete(authTokens).where(lt(authTokens.expiresAt, new Date())).catch(() => {});
}
