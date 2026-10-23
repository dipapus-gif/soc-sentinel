import { db } from "@/db";
import { siemIntegrations } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await db.delete(siemIntegrations).where(eq(siemIntegrations.id, Number(id)));
  return Response.json({ ok: true });
}
