import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits, users } from "@/db/schema";
import { hashPassword, PASSWORD_MAX, PASSWORD_MIN } from "@/lib/password";
import { generateRecoveryCode, hashRecoveryCode } from "@/lib/recovery";
import { consumeAuthToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  token: z.string().trim().min(1).max(200),
  newPassword: z
    .string()
    .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters.`)
    .max(PASSWORD_MAX, "Password is too long."),
});

const INVALID = "This reset link is invalid or has expired. Request a new one.";

/**
 * Finishes the e-mailed "reset your password" flow started by /api/auth/forgot-password.
 * Body: { token, newPassword }. Like the recovery-code reset, this also issues a new recovery
 * code (the old one, and this link, both stop working) so the two reset paths stay equivalent.
 */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? INVALID }, { status: 400 });
  }
  const { token, newPassword } = parsed.data;

  const userId = await consumeAuthToken(token, "reset_password");
  if (!userId) return Response.json({ error: INVALID }, { status: 401 });

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return Response.json({ error: INVALID }, { status: 401 });

  const newCode = generateRecoveryCode();
  const [passwordHash, recoveryHash] = await Promise.all([hashPassword(newPassword), hashRecoveryCode(newCode)]);
  await db.update(users).set({ passwordHash, recoveryHash }).where(eq(users.id, user.id));

  // They proved who they are, so clear the sign-in lockout for this account.
  await db.delete(rateLimits).where(eq(rateLimits.key, `login-email:${user.email}`)).catch(() => {});

  return Response.json({ ok: true, email: user.email, recoveryCode: newCode });
}
