import { db } from "@/db";
import { siemIntegrations } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { encryptSecret, maskSecret } from "@/lib/secrets";

export const dynamic = "force-dynamic";

const MAX_INTEGRATIONS_PER_USER = 20;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const rows = await db
    .select()
    .from(siemIntegrations)
    .where(eq(siemIntegrations.userId, user.id))
    .orderBy(desc(siemIntegrations.createdAt));
  const sanitized = rows.map((r) => ({ ...r, apiKey: maskSecret(r.apiKey) }));
  return Response.json({ integrations: sanitized });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
  if (!name) return Response.json({ error: "Name is required" }, { status: 400 });

  const existing = await db
    .select({ id: siemIntegrations.id })
    .from(siemIntegrations)
    .where(eq(siemIntegrations.userId, user.id));
  if (existing.length >= MAX_INTEGRATIONS_PER_USER) {
    return Response.json({ error: "Integration limit reached. Delete one first." }, { status: 400 });
  }

  const [created] = await db
    .insert(siemIntegrations)
    .values({
      userId: user.id,
      name,
      platform: body.platform || "splunk",
      endpointUrl: typeof body.endpointUrl === "string" ? body.endpointUrl.trim().slice(0, 500) : "",
      apiKey: encryptSecret(typeof body.apiKey === "string" ? body.apiKey.slice(0, 2000) : ""),
      status: "disconnected",
    })
    .returning();

  return Response.json({ integration: { ...created, apiKey: maskSecret(created.apiKey) } }, { status: 201 });
}
