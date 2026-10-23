import { db } from "@/db";
import { assets } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db.select().from(assets).orderBy(desc(assets.createdAt));
  return Response.json({ assets: rows });
}

export async function POST(req: Request) {
  const body = await req.json();
  const value = typeof body.value === "string" ? body.value.trim() : "";
  if (!value) return Response.json({ error: "Value is required" }, { status: 400 });

  const [created] = await db
    .insert(assets)
    .values({
      name: body.name || value,
      type: body.type || "domain",
      value,
      owner: body.owner || "",
      criticality: body.criticality || "medium",
    })
    .returning();

  return Response.json({ asset: created }, { status: 201 });
}
