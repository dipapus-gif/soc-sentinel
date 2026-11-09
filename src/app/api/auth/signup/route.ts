import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { clientIp, startSession } from "@/lib/auth";
import { appOrigin, isEmailConfigured, sendEmail, verifyEmailContent } from "@/lib/email";
import { hashPassword, PASSWORD_MAX, PASSWORD_MIN } from "@/lib/password";
import { generateRecoveryCode, hashRecoveryCode } from "@/lib/recovery";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { getAuthSecret } from "@/lib/session";
import { createAuthToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(60, "Name is too long."),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address.")),
  password: z
    .string()
    .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters.`)
    .max(PASSWORD_MAX, "Password is too long."),
});

export async function POST(req: Request) {
  if (process.env.SIGNUP_ENABLED === "false") {
    return Response.json({ error: "Sign-ups are currently closed." }, { status: 403 });
  }
  if (!getAuthSecret()) {
    return Response.json({ error: "Server is not configured yet (AUTH_SECRET missing)." }, { status: 503 });
  }

  const limit = await rateLimit(`signup:${clientIp(req)}`, 5, 60 * 60);
  if (!limit.ok) return tooManyRequests(limit, "sign-up attempts");

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid details." }, { status: 400 });
  }
  const { name, email, password } = parsed.data;

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (existing) {
    return Response.json({ error: "An account with this email already exists. Try signing in." }, { status: 409 });
  }

  const recoveryCode = generateRecoveryCode();
  const [passwordHash, recoveryHash] = await Promise.all([hashPassword(password), hashRecoveryCode(recoveryCode)]);
  const [created] = await db
    .insert(users)
    .values({ name, email, passwordHash, recoveryHash })
    .onConflictDoNothing()
    .returning({ id: users.id, email: users.email, name: users.name });
  if (!created) {
    return Response.json({ error: "An account with this email already exists. Try signing in." }, { status: 409 });
  }

  await startSession(created);

  // Best-effort: a verification e-mail only goes out when RESEND_API_KEY is configured (see src/lib/email.ts).
  // Its success or failure never blocks sign-up — the recovery code above always works regardless.
  let verificationEmailSent = false;
  if (isEmailConfigured()) {
    const token = await createAuthToken(created.id, "verify_email");
    const link = `${appOrigin(req)}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
    verificationEmailSent = await sendEmail({ to: created.email, ...verifyEmailContent(link) });
  }

  // Shown to the person once; only a hash is stored.
  return Response.json({ ok: true, recoveryCode, emailConfigured: isEmailConfigured(), verificationEmailSent }, { status: 201 });
}
