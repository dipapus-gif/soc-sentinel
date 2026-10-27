import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits, users } from "@/db/schema";
import { clientIp } from "@/lib/auth";
import { hashPassword, PASSWORD_MAX, PASSWORD_MIN, verifyAgainstDummy } from "@/lib/password";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { generateRecoveryCode, hashRecoveryCode, verifyRecoveryCode } from "@/lib/recovery";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  recoveryCode: z.string().trim().min(1).max(64),
  newPassword: z
    .string()
    .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters.`)
    .max(PASSWORD_MAX, "Password is too long."),
});

const INVALID = "That email and recovery code do not match.";

/**
 * Reset a forgotten password with the account's recovery code.
 * Body: { email, recoveryCode, newPassword }. On success returns a NEW recovery code (the old one stops working).
 */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? INVALID }, { status: 400 });
  }
  const { email, recoveryCode, newPassword } = parsed.data;

  const byIp = await rateLimit(`reset-ip:${clientIp(req)}`, 15, 15 * 60);
  if (!byIp.ok) return tooManyRequests(byIp, "reset attempts");
  const byEmail = await rateLimit(`reset-email:${email}`, 5, 15 * 60);
  if (!byEmail.ok) return tooManyRequests(byEmail, "reset attempts");

  const [user] = await db.select().from(users).where(eq(users.email, email));
  // Same work and the same answer whether the email exists, has no recovery code, or the code is wrong.
  const valid = user ? await verifyRecoveryCode(recoveryCode, user.recoveryHash) : await verifyAgainstDummy(recoveryCode);
  if (!user || !valid) return Response.json({ error: INVALID }, { status: 401 });

  const newCode = generateRecoveryCode();
  const [passwordHash, recoveryHash] = await Promise.all([hashPassword(newPassword), hashRecoveryCode(newCode)]);
  await db.update(users).set({ passwordHash, recoveryHash }).where(eq(users.id, user.id));

  // They proved who they are, so clear the sign-in lockout for this account.
  await db.delete(rateLimits).where(eq(rateLimits.key, `login-email:${email}`)).catch(() => {});

  return Response.json({ ok: true, recoveryCode: newCode });
}
