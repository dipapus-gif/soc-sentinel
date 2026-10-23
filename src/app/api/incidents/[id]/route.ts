import { db } from "@/db";
import { incidentEvents, incidents } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const incidentId = Number(id);
  const [incident] = await db.select().from(incidents).where(eq(incidents.id, incidentId));
  if (!incident) return Response.json({ error: "Not found" }, { status: 404 });
  const events = await db
    .select()
    .from(incidentEvents)
    .where(eq(incidentEvents.incidentId, incidentId))
    .orderBy(incidentEvents.createdAt);
  return Response.json({ incident, events });
}

export async function PATCH(req: Request, { params }: Params) {
  const { id } = await params;
  const incidentId = Number(id);
  const body = await req.json();

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const key of ["title", "description", "severity", "status", "category", "affectedAssets", "assignedTo"]) {
    if (key in body) updates[key] = body[key];
  }
  if (Array.isArray(body.mitreTechniques)) updates.mitreTechniques = body.mitreTechniques;

  const [updated] = await db.update(incidents).set(updates).where(eq(incidents.id, incidentId)).returning();
  if (!updated) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ incident: updated });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  const incidentId = Number(id);
  await db.delete(incidents).where(eq(incidents.id, incidentId));
  return Response.json({ ok: true });
}
