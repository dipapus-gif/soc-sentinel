import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { hashPassword, PASSWORD_MAX, PASSWORD_MIN, verifyPassword } from "@/lib/password";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(256),
  newPassword: z
    .string()
    .min(PASSWORD_MIN, `New password must be at least ${PASSWORD_MIN} characters.`)
    .max(PASSWORD_MAX, "New password is too long."),
});

/** Change the password of the signed-in user. Body: { currentPassword, newPassword }. */
export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid details." }, { status: 400 });
  }

  const limit = await rateLimit(`account-password:${session.id}`, 8, 15 * 60);
  if (!limit.ok) return tooManyRequests(limit, "attempts");

  const [user] = await db.select().from(users).where(eq(users.id, session.id));
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return Response.json({ error: "Your current password is incorrect." }, { status: 400 });
  }

  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.newPassword) }).where(eq(users.id, user.id));
  return Response.json({ ok: true });
}
