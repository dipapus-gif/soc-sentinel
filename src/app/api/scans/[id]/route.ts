import { db } from "@/db";
import { scans } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const [scan] = await db.select().from(scans).where(and(eq(scans.id, Number(id)), eq(scans.userId, user.id)));
  if (!scan) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ scan });
}

export async function DELETE(_req: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  await db.delete(scans).where(and(eq(scans.id, Number(id)), eq(scans.userId, user.id)));
  return Response.json({ ok: true });
}
