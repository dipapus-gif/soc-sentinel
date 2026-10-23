import { db } from "@/db";
import { siemIntegrations } from "@/db/schema";
import { eq } from "drizzle-orm";
import { assertPublicHost } from "@/lib/netguard";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const { id } = await params;
  const integrationId = Number(id);
  const [integration] = await db.select().from(siemIntegrations).where(eq(siemIntegrations.id, integrationId));
  if (!integration) return Response.json({ error: "Not found" }, { status: 404 });

  let status: "connected" | "error" = "error";
  let message = "";

  if (!integration.endpointUrl) {
    message = "No endpoint URL configured.";
  } else {
    try {
      const target = new URL(integration.endpointUrl);
      if (target.protocol !== "https:" && target.protocol !== "http:") throw new Error("Only http(s) endpoints are allowed.");
      await assertPublicHost(target.hostname);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(target.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: integration.apiKey ? { Authorization: `Bearer ${integration.apiKey}` } : undefined,
      });
      clearTimeout(timeout);
      // Any HTTP response (even auth errors) means the endpoint is reachable.
      status = "connected";
      message = `Reached endpoint — HTTP ${res.status}.`;
    } catch (err) {
      status = "error";
      message = err instanceof Error ? err.message : "Could not reach endpoint.";
    }
  }

  const [updated] = await db
    .update(siemIntegrations)
    .set({ status, lastSyncAt: new Date() })
    .where(eq(siemIntegrations.id, integrationId))
    .returning();

  return Response.json({ integration: { ...updated, apiKey: "" }, message });
}
