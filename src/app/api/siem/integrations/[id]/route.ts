import { db } from "@/db";
import { siemIntegrations } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  await db
    .delete(siemIntegrations)
    .where(and(eq(siemIntegrations.id, Number(id)), eq(siemIntegrations.userId, user.id)));
  return Response.json({ ok: true });
}
