import { db } from "@/db";
import { incidentEvents, incidents } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  const incidentId = Number(id);
  const body = await req.json();
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return Response.json({ error: "Message is required" }, { status: 400 });

  const [event] = await db
    .insert(incidentEvents)
    .values({ incidentId, author: body.author || "SOC Analyst", message })
    .returning();

  await db.update(incidents).set({ updatedAt: new Date() }).where(eq(incidents.id, incidentId));

  return Response.json({ event }, { status: 201 });
}
