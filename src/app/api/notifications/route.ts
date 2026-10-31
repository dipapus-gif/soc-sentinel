import { db } from "@/db";
import { incidents, scans, siemAlerts } from "@/db/schema";
import { and, desc, eq, gte, isNotNull } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

export type Severity = "low" | "medium" | "high" | "critical";

export type NotificationItem = {
  id: string; // stable, e.g. "incident-12", used to tell new items from ones already seen
  kind: "incident" | "siem" | "scan";
  severity: Severity;
  title: string;
  body: string;
  href: string;
  createdAt: string; // ISO
};

function asSeverity(value: string): Severity {
  return value === "critical" || value === "high" || value === "medium" ? value : "low";
}

function scanSeverity(score: number): Severity {
  if (score >= 85) return "critical";
  if (score >= 70) return "high";
  if (score >= 40) return "medium";
  return "low";
}

/** Recent things worth telling the signed-in user about: new incidents, SIEM alerts and finished scans. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [incidentRows, alertRows, scanRows] = await Promise.all([
    db
      .select()
      .from(incidents)
      .where(and(eq(incidents.userId, user.id), gte(incidents.createdAt, since)))
      .orderBy(desc(incidents.createdAt))
      .limit(15),
    db
      .select()
      .from(siemAlerts)
      .where(and(eq(siemAlerts.userId, user.id), gte(siemAlerts.receivedAt, since)))
      .orderBy(desc(siemAlerts.receivedAt))
      .limit(15),
    db
      .select()
      .from(scans)
      .where(
        and(
          eq(scans.userId, user.id),
          eq(scans.status, "completed"),
          isNotNull(scans.completedAt),
          gte(scans.completedAt, since)
        )
      )
      .orderBy(desc(scans.completedAt))
      .limit(15),
  ]);

  const items: NotificationItem[] = [
    ...incidentRows.map((r) => ({
      id: `incident-${r.id}`,
      kind: "incident" as const,
      severity: asSeverity(r.severity),
      title: `New incident: ${r.title}`,
      body: `${r.severity} severity, ${r.status}${r.affectedAssets ? `, ${r.affectedAssets}` : ""}`,
      href: `/dashboard/incidents/${r.id}`,
      createdAt: r.createdAt.toISOString(),
    })),
    ...alertRows.map((r) => ({
      id: `siem-${r.id}`,
      kind: "siem" as const,
      severity: asSeverity(r.severity),
      title: `SIEM alert: ${r.alertName}`,
      body: [r.sourceIp && `from ${r.sourceIp}`, r.mitreTechnique].filter(Boolean).join(", ") || r.ruleName,
      href: "/dashboard/siem",
      createdAt: r.receivedAt.toISOString(),
    })),
    ...scanRows.map((r) => ({
      id: `scan-${r.id}`,
      kind: "scan" as const,
      severity: scanSeverity(r.riskScore),
      title: `Scan finished: ${r.target}`,
      body: `Risk score ${r.riskScore}/100`,
      href: `/dashboard/scanner/${r.id}`,
      createdAt: (r.completedAt ?? r.createdAt).toISOString(),
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30);

  return Response.json({ notifications: items });
}
