import { db } from "@/db";
import { siemAlerts, siemIntegrations } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { maskSecret } from "@/lib/secrets";
import SiemWorkspace from "@/components/dashboard/SiemWorkspace";

export const dynamic = "force-dynamic";

export default async function SiemPage() {
  const user = await requireUser();
  const [integrations, alerts] = await Promise.all([
    db.select().from(siemIntegrations).where(eq(siemIntegrations.userId, user.id)).orderBy(desc(siemIntegrations.createdAt)),
    db.select().from(siemAlerts).where(eq(siemAlerts.userId, user.id)).orderBy(desc(siemAlerts.receivedAt)).limit(100),
  ]);

  const sanitized = integrations.map((i) => ({ ...i, apiKey: maskSecret(i.apiKey) }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">SIEM Integrations</h1>
        <p className="mt-1 text-sm text-slate-400">Connect Splunk, Wazuh, or other SIEM/EDR platforms to sync and escalate alerts.</p>
      </div>
      <SiemWorkspace initialIntegrations={sanitized} initialAlerts={alerts} />
    </div>
  );
}
