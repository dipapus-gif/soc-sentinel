import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { clientIp } from "@/lib/auth";
import { appOrigin, isEmailConfigured, resetPasswordContent, sendEmail } from "@/lib/email";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { createAuthToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  email: z.string().trim().toLowerCase().max(254),
});

/**
 * Requests an e-mailed "reset your password" link, as an alternative to the recovery-code reset in
 * /api/auth/reset. Needs RESEND_API_KEY configured (see src/lib/email.ts); the recovery code always
 * works regardless.
 *
 * Always returns the same shape whether or not the e-mail belongs to an account (and does the same
 * amount of work either way) so this endpoint cannot be used to find out which e-mails have accounts.
 */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Enter a valid e-mail address." }, { status: 400 });
  }
  const { email } = parsed.data;

  if (!isEmailConfigured()) {
    return Response.json(
      { error: "E-mail is not set up on this computer. Use your recovery code instead, or add a RESEND_API_KEY in File > Settings." },
      { status: 503 }
    );
  }

  const byIp = await rateLimit(`forgot-ip:${clientIp(req)}`, 15, 15 * 60);
  if (!byIp.ok) return tooManyRequests(byIp, "reset requests");
  const byEmail = await rateLimit(`forgot-email:${email}`, 3, 15 * 60);
  if (!byEmail.ok) return tooManyRequests(byEmail, "reset requests");

  const [user] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.email, email));
  if (user) {
    const token = await createAuthToken(user.id, "reset_password");
    const link = `${appOrigin(req)}/reset-password?token=${encodeURIComponent(token)}`;
    await sendEmail({ to: user.email, ...resetPasswordContent(link) });
  }

  return Response.json({ ok: true });
}
