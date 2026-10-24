import { db } from "@/db";
import { incidents } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const rows = await db
    .select()
    .from(incidents)
    .where(eq(incidents.userId, user.id))
    .orderBy(desc(incidents.createdAt));
  return Response.json({ incidents: rows });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 300) : "";
  if (!title) {
    return Response.json({ error: "Title is required" }, { status: 400 });
  }

  const [created] = await db
    .insert(incidents)
    .values({
      userId: user.id,
      title,
      description: typeof body.description === "string" ? body.description.slice(0, 20000) : "",
      severity: body.severity ?? "medium",
      status: body.status ?? "open",
      category: body.category ?? "other",
      affectedAssets: body.affectedAssets ?? "",
      mitreTechniques: Array.isArray(body.mitreTechniques) ? body.mitreTechniques : [],
      assignedTo: body.assignedTo || "Unassigned",
      reportedBy: body.reportedBy || user.name,
      source: body.source || "manual",
    })
    .returning();

  return Response.json({ incident: created }, { status: 201 });
}
