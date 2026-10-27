import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { generateRecoveryCode, hashRecoveryCode } from "@/lib/recovery";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({ currentPassword: z.string().min(1, "Enter your current password.").max(256) });

/** Create a new recovery code for the signed-in user (the old one stops working). Body: { currentPassword }. */
export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid details." }, { status: 400 });
  }

  const limit = await rateLimit(`account-recovery:${session.id}`, 8, 15 * 60);
  if (!limit.ok) return tooManyRequests(limit, "attempts");

  const [user] = await db.select().from(users).where(eq(users.id, session.id));
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return Response.json({ error: "Your current password is incorrect." }, { status: 400 });
  }

  const recoveryCode = generateRecoveryCode();
  await db.update(users).set({ recoveryHash: await hashRecoveryCode(recoveryCode) }).where(eq(users.id, user.id));
  return Response.json({ ok: true, recoveryCode });
}
