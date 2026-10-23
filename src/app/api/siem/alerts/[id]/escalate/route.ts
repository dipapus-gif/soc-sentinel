import { db } from "@/db";
import { incidents, siemAlerts } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const { id } = await params;
  const [alert] = await db.select().from(siemAlerts).where(eq(siemAlerts.id, Number(id)));
  if (!alert) return Response.json({ error: "Not found" }, { status: 404 });

  const [incident] = await db
    .insert(incidents)
    .values({
      title: alert.alertName,
      description: `Escalated from SIEM alert (rule: ${alert.ruleName}). Source IP: ${alert.sourceIp}, Destination IP: ${alert.destIp}.`,
      severity: alert.severity,
      status: "open",
      category: "siem-escalation",
      affectedAssets: `${alert.sourceIp} -> ${alert.destIp}`,
      mitreTechniques: alert.mitreTechnique ? [alert.mitreTechnique] : [],
      source: "siem",
    })
    .returning();

  return Response.json({ incident }, { status: 201 });
}
