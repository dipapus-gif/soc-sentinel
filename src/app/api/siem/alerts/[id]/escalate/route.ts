import { db } from "@/db";
import { incidents, siemAlerts } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const [alert] = await db
    .select()
    .from(siemAlerts)
    .where(and(eq(siemAlerts.id, Number(id)), eq(siemAlerts.userId, user.id)));
  if (!alert) return Response.json({ error: "Not found" }, { status: 404 });

  const [incident] = await db
    .insert(incidents)
    .values({
      userId: user.id,
      reportedBy: user.name,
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
