import { db } from "@/db";
import { scans, threatIntel } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import SatelliteRadar from "@/components/dashboard/SatelliteRadar";
import { Satellite } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SatellitePage() {
  const user = await requireUser();
  const [recentScans, recentThreats] = await Promise.all([
    db.select().from(scans).where(eq(scans.userId, user.id)).orderBy(desc(scans.createdAt)).limit(20),
    db.select().from(threatIntel).where(eq(threatIntel.userId, user.id)).orderBy(desc(threatIntel.lastSeen)).limit(20),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Global Scan Radar</h1>
        <p className="mt-1 text-sm text-slate-400">
          Live satellite-style radar visualizing your recent vulnerability scans and active threat indicators.
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8">
        <SatelliteRadar scans={recentScans} threats={recentThreats} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <Satellite className="h-5 w-5 text-emerald-400" />
          <div>
            <p className="text-xs text-slate-500">Monitored Scans</p>
            <p className="text-lg font-bold text-white">{recentScans.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <span className="h-5 w-5 rounded-full bg-rose-400/20 ring-2 ring-rose-400/50" />
          <div>
            <p className="text-xs text-slate-500">Active Threat Indicators</p>
            <p className="text-lg font-bold text-white">{recentThreats.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <span className="h-5 w-5 rounded-full bg-emerald-400/20 ring-2 ring-emerald-400/50" />
          <div>
            <p className="text-xs text-slate-500">Radar Sweep</p>
            <p className="text-lg font-bold text-white">Live</p>
          </div>
        </div>
      </div>
    </div>
  );
}
