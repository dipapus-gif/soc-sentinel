import Link from "next/link";
import { db } from "@/db";
import { incidents, scans, siemAlerts, threatIntel } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { SeverityBadge, StatusBadge } from "@/components/ui/Badge";
import { relativeTime } from "@/lib/format";
import { SeverityPie, ActivityBar } from "@/components/dashboard/OverviewCharts";
import { AlertTriangle, Radar, ShieldAlert, Server, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardOverview() {
  const user = await requireUser();
  const [allIncidents, allScans, allThreats, allAlerts] = await Promise.all([
    db.select().from(incidents).where(eq(incidents.userId, user.id)).orderBy(desc(incidents.createdAt)),
    db.select().from(scans).where(eq(scans.userId, user.id)).orderBy(desc(scans.createdAt)),
    db.select().from(threatIntel).where(eq(threatIntel.userId, user.id)).orderBy(desc(threatIntel.lastSeen)),
    db.select().from(siemAlerts).where(eq(siemAlerts.userId, user.id)).orderBy(desc(siemAlerts.receivedAt)),
  ]);

  const openIncidents = allIncidents.filter((i) => i.status === "open" || i.status === "investigating");
  const criticalThreats = allThreats.filter((t) => t.severity === "critical" || t.severity === "high");
  const avgRisk = allScans.length
    ? Math.round(allScans.reduce((sum, s) => sum + (s.riskScore ?? 0), 0) / allScans.length)
    : 0;

  const severityData = ["low", "medium", "high", "critical"].map((sev) => ({
    name: sev,
    value: allIncidents.filter((i) => i.severity === sev).length,
  }));

  const last7 = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const label = d.toLocaleDateString("en-US", { weekday: "short" });
    const dayKey = d.toDateString();
    return {
      name: label,
      scans: allScans.filter((s) => new Date(s.createdAt).toDateString() === dayKey).length,
      incidents: allIncidents.filter((i) => new Date(i.createdAt).toDateString() === dayKey).length,
    };
  });

  const stats = [
    { label: "Open Incidents", value: openIncidents.length, icon: AlertTriangle, href: "/dashboard/incidents", accent: "text-rose-400 bg-rose-500/10" },
    { label: "High/Critical IOCs", value: criticalThreats.length, icon: ShieldAlert, href: "/dashboard/threat-intel", accent: "text-amber-400 bg-amber-500/10" },
    { label: "Scans Run", value: allScans.length, icon: Radar, href: "/dashboard/scanner", accent: "text-emerald-400 bg-emerald-500/10" },
    { label: "SIEM Alerts", value: allAlerts.length, icon: Server, href: "/dashboard/siem", accent: "text-sky-400 bg-sky-500/10" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Security Operations Overview</h1>
        <p className="mt-1 text-sm text-slate-400">Real-time snapshot across scanning, threat intel, SIEM, and incident response.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-emerald-500/30"
          >
            <div className="flex items-center justify-between">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.accent}`}>
                <s.icon className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-1 group-hover:text-emerald-400" />
            </div>
            <p className="mt-4 text-3xl font-bold text-white">{s.value}</p>
            <p className="mt-1 text-sm text-slate-400">{s.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">7-Day Activity</h2>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Scans</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-400" /> Incidents</span>
            </div>
          </div>
          <ActivityBar data={last7} />
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-sm font-semibold text-white">Incident Severity Mix</h2>
          <SeverityPie data={severityData} />
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-400">
            {severityData.map((s) => (
              <div key={s.name} className="flex items-center justify-between rounded-lg bg-white/5 px-2 py-1">
                <span className="capitalize">{s.name}</span>
                <span className="font-semibold text-white">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Incidents</h2>
            <Link href="/dashboard/incidents" className="text-xs font-medium text-emerald-400 hover:text-emerald-300">View all</Link>
          </div>
          <div className="space-y-2">
            {allIncidents.slice(0, 5).map((i) => (
              <Link
                key={i.id}
                href={`/dashboard/incidents/${i.id}`}
                className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2.5 hover:border-emerald-500/20"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-200">{i.title}</p>
                  <p className="text-xs text-slate-500">{relativeTime(i.createdAt)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <SeverityBadge severity={i.severity} />
                  <StatusBadge status={i.status} />
                </div>
              </Link>
            ))}
            {allIncidents.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No incidents yet.</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Scans</h2>
            <Link href="/dashboard/scanner" className="text-xs font-medium text-emerald-400 hover:text-emerald-300">View all</Link>
          </div>
          <div className="space-y-2">
            {allScans.slice(0, 5).map((s) => (
              <Link
                key={s.id}
                href={`/dashboard/scanner/${s.id}`}
                className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2.5 hover:border-emerald-500/20"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-200">{s.target}</p>
                  <p className="text-xs text-slate-500">{relativeTime(s.createdAt)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-slate-400">Risk {s.riskScore}</span>
                  <StatusBadge status={s.status} />
                </div>
              </Link>
            ))}
            {allScans.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No scans yet. Run your first scan.</p>}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 text-sm text-emerald-200">
        Average scan risk score: <span className="font-bold">{avgRisk}/100</span> across {allScans.length} scan(s).
        Use the AI Co-Pilot (bottom right) for guidance on remediating any findings.
      </div>
    </div>
  );
}
