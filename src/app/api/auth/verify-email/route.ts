import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { consumeAuthToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Clicked from the "confirm your e-mail" link. Consumes the token, marks the address verified, then
 *  sends the person on to the dashboard (which itself sends them to /login first if they are signed out). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const userId = token ? await consumeAuthToken(token, "verify_email") : null;

  if (userId) {
    await db.update(users).set({ emailVerified: true }).where(eq(users.id, userId));
  }

  const dest = new URL("/dashboard/account", req.url);
  dest.search = userId ? "verified=1" : "verified=0";
  return Response.redirect(dest, 303);
}
