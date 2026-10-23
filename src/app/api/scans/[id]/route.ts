import { db } from "@/db";
import { scans } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const [scan] = await db.select().from(scans).where(eq(scans.id, Number(id)));
  if (!scan) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ scan });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await db.delete(scans).where(eq(scans.id, Number(id)));
  return Response.json({ ok: true });
}
