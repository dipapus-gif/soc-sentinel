import { db } from "@/db";
import { siemAlerts, siemIntegrations } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db.select().from(siemAlerts).orderBy(desc(siemAlerts.receivedAt)).limit(100);
  return Response.json({ alerts: rows });
}

const RULE_LIBRARY = [
  { alertName: "Multiple failed SSH logins", severity: "high", ruleName: "auth_bruteforce_ssh", mitre: "T1110" },
  { alertName: "Suspicious PowerShell encoded command", severity: "critical", ruleName: "ps_encoded_cmd", mitre: "T1059" },
  { alertName: "New admin account created", severity: "medium", ruleName: "account_manipulation", mitre: "T1098" },
  { alertName: "Outbound connection to known C2 IP", severity: "critical", ruleName: "ti_c2_match", mitre: "T1071" },
  { alertName: "Mass file rename detected (possible ransomware)", severity: "critical", ruleName: "ransomware_behavior", mitre: "T1486" },
  { alertName: "Phishing email reported by user", severity: "medium", ruleName: "phishing_report", mitre: "T1566" },
  { alertName: "Port scan detected from internal host", severity: "medium", ruleName: "internal_portscan", mitre: "T1046" },
  { alertName: "Impossible travel login anomaly", severity: "high", ruleName: "ueba_impossible_travel", mitre: "T1078" },
  { alertName: "Security log cleared", severity: "high", ruleName: "log_clear_event", mitre: "T1070" },
  { alertName: "Unusual data transfer volume to cloud storage", severity: "high", ruleName: "dlp_cloud_exfil", mitre: "T1567" },
];

function randomIp() {
  const rnd = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
  return `${rnd(1, 223)}.${rnd(0, 255)}.${rnd(0, 255)}.${rnd(1, 254)}`;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const integrationId = body.integrationId ? Number(body.integrationId) : null;
  const count = Math.min(Number(body.count) || 4, 15);

  const rows = Array.from({ length: count }).map(() => {
    const rule = RULE_LIBRARY[Math.floor(Math.random() * RULE_LIBRARY.length)];
    return {
      integrationId,
      alertName: rule.alertName,
      severity: rule.severity,
      sourceIp: randomIp(),
      destIp: randomIp(),
      ruleName: rule.ruleName,
      mitreTechnique: rule.mitre,
      rawEvent: { note: "Simulated event for demo/training purposes.", rule: rule.ruleName },
    };
  });

  const inserted = await db.insert(siemAlerts).values(rows).returning();

  if (integrationId) {
    await db.update(siemIntegrations).set({ lastSyncAt: new Date() }).where(eq(siemIntegrations.id, integrationId));
  }

  return Response.json({ alerts: inserted }, { status: 201 });
}
