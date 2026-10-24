import { db } from "@/db";
import { threatIntel } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import ThreatIntelFeed from "@/components/dashboard/ThreatIntelFeed";

export const dynamic = "force-dynamic";

export default async function ThreatIntelPage() {
  const user = await requireUser();
  const items = await db
    .select()
    .from(threatIntel)
    .where(eq(threatIntel.userId, user.id))
    .orderBy(desc(threatIntel.lastSeen))
    .limit(200);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Threat Intelligence Feed</h1>
        <p className="mt-1 text-sm text-slate-400">
          Indicators of compromise (IOCs) — IPs, domains, and file hashes — correlated with threat type and MITRE ATT&CK techniques.
        </p>
      </div>
      <ThreatIntelFeed initialItems={items} />
    </div>
  );
}
