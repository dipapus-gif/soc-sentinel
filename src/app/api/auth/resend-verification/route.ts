import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { appOrigin, isEmailConfigured, sendEmail, verifyEmailContent } from "@/lib/email";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { createAuthToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Re-sends the "confirm your e-mail" link to the signed-in user. */
export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  if (!isEmailConfigured()) {
    return Response.json(
      { error: "E-mail is not set up on this computer. Add a RESEND_API_KEY in File > Settings to enable it." },
      { status: 503 }
    );
  }

  const limit = await rateLimit(`resend-verify:${session.id}`, 5, 15 * 60);
  if (!limit.ok) return tooManyRequests(limit, "attempts");

  const [user] = await db.select().from(users).where(eq(users.id, session.id));
  if (!user) return unauthorized();
  if (user.emailVerified) return Response.json({ ok: true, alreadyVerified: true });

  const token = await createAuthToken(user.id, "verify_email");
  const link = `${appOrigin(req)}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
  const sent = await sendEmail({ to: user.email, ...verifyEmailContent(link) });
  if (!sent) {
    return Response.json({ error: "Could not send the e-mail. Check RESEND_API_KEY in File > Settings." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
