import { db } from "@/db";
import { siemIntegrations } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db.select().from(siemIntegrations).orderBy(desc(siemIntegrations.createdAt));
  const sanitized = rows.map((r) => ({ ...r, apiKey: r.apiKey ? "••••••••" + r.apiKey.slice(-4) : "" }));
  return Response.json({ integrations: sanitized });
}

export async function POST(req: Request) {
  const body = await req.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return Response.json({ error: "Name is required" }, { status: 400 });

  const [created] = await db
    .insert(siemIntegrations)
    .values({
      name,
      platform: body.platform || "splunk",
      endpointUrl: body.endpointUrl || "",
      apiKey: body.apiKey || "",
      status: "disconnected",
    })
    .returning();

  return Response.json({ integration: { ...created, apiKey: "" } }, { status: 201 });
}
