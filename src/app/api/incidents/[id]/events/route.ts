import { db } from "@/db";
import { incidentEvents, incidents } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const incidentId = Number(id);
  const body = await req.json().catch(() => ({}));
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 5000) : "";
  if (!message) return Response.json({ error: "Message is required" }, { status: 400 });

  // The incident must belong to the signed-in user before a note can be added.
  const [incident] = await db
    .select({ id: incidents.id })
    .from(incidents)
    .where(and(eq(incidents.id, incidentId), eq(incidents.userId, user.id)));
  if (!incident) return Response.json({ error: "Not found" }, { status: 404 });

  const [event] = await db
    .insert(incidentEvents)
    .values({ incidentId, author: body.author || user.name, message })
    .returning();

  await db
    .update(incidents)
    .set({ updatedAt: new Date() })
    .where(and(eq(incidents.id, incidentId), eq(incidents.userId, user.id)));

  return Response.json({ event }, { status: 201 });
}
