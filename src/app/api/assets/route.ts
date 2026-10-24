import { db } from "@/db";
import { assets } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const rows = await db.select().from(assets).where(eq(assets.userId, user.id)).orderBy(desc(assets.createdAt));
  return Response.json({ assets: rows });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const value = typeof body.value === "string" ? body.value.trim().slice(0, 500) : "";
  if (!value) return Response.json({ error: "Value is required" }, { status: 400 });

  const [created] = await db
    .insert(assets)
    .values({
      userId: user.id,
      name: body.name || value,
      type: body.type || "domain",
      value,
      owner: body.owner || "",
      criticality: body.criticality || "medium",
    })
    .returning();

  return Response.json({ asset: created }, { status: 201 });
}
