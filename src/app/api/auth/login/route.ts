import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { clientIp, startSession } from "@/lib/auth";
import { verifyAgainstDummy, verifyPassword } from "@/lib/password";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { getAuthSecret } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(256),
});

const INVALID = "Incorrect email or password.";

export async function POST(req: Request) {
  if (!getAuthSecret()) {
    return Response.json({ error: "Server is not configured yet (AUTH_SECRET missing)." }, { status: 503 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: INVALID }, { status: 400 });
  const { email, password } = parsed.data;

  // Slow down guessing: per network address, and per account.
  const byIp = await rateLimit(`login-ip:${clientIp(req)}`, 30, 15 * 60);
  if (!byIp.ok) return tooManyRequests(byIp, "sign-in attempts");
  const byEmail = await rateLimit(`login-email:${email}`, 8, 15 * 60);
  if (!byEmail.ok) return tooManyRequests(byEmail, "sign-in attempts");

  const [user] = await db.select().from(users).where(eq(users.email, email));
  const valid = user ? await verifyPassword(password, user.passwordHash) : await verifyAgainstDummy(password);
  if (!user || !valid) return Response.json({ error: INVALID }, { status: 401 });

  await startSession({ id: user.id, email: user.email, name: user.name });
  return Response.json({ ok: true });
}
