import { db } from "@/db";
import { incidents } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db.select().from(incidents).orderBy(desc(incidents.createdAt));
  return Response.json({ incidents: rows });
}

export async function POST(req: Request) {
  const body = await req.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) {
    return Response.json({ error: "Title is required" }, { status: 400 });
  }

  const [created] = await db
    .insert(incidents)
    .values({
      title,
      description: body.description ?? "",
      severity: body.severity ?? "medium",
      status: body.status ?? "open",
      category: body.category ?? "other",
      affectedAssets: body.affectedAssets ?? "",
      mitreTechniques: Array.isArray(body.mitreTechniques) ? body.mitreTechniques : [],
      assignedTo: body.assignedTo || "Unassigned",
      reportedBy: body.reportedBy || "SOC Analyst",
      source: body.source || "manual",
    })
    .returning();

  return Response.json({ incident: created }, { status: 201 });
}
