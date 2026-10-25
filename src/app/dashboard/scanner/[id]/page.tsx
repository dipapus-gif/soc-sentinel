import { db } from "@/db";
import { scans } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/format";
import EscalateScanButton from "@/components/dashboard/EscalateScanButton";
import VirusTotalPanel from "@/components/dashboard/VirusTotalPanel";
import { buildIncidentFromScan } from "@/lib/incidentReport";
import { vtConfigured, type VtReport } from "@/lib/virustotal";
import type { DnsInfo, PortResult, WebCheckResult } from "@/lib/scanner";
import { AlertTriangle, CheckCircle2, Globe, Network, ShieldQuestion, XCircle } from "lucide-react";

export const dynamic = "force-dynamic";

type ScanResults = {
  ports?: PortResult[];
  web?: WebCheckResult | null;
  dnsInfo?: DnsInfo | null;
  vt?: VtReport | null;
  hostname?: string;
};

export default async function ScanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [scan] = await db
    .select()
    .from(scans)
    .where(and(eq(scans.id, Number(id)), eq(scans.userId, user.id)));
  if (!scan) notFound();

  const results = (scan.results ?? {}) as ScanResults;
  const ports = results.ports ?? [];
  const web = results.web ?? null;
  const dnsInfo = results.dnsInfo ?? null;
  const vt = results.vt ?? null;
  const canUseVt = vtConfigured();
  const openPorts = ports.filter((p) => p.state === "open");
  const findings = scan.summary ? scan.summary.split(" | ") : [];

  const riskColor =
    scan.riskScore >= 70 ? "text-rose-400" : scan.riskScore >= 40 ? "text-orange-400" : scan.riskScore >= 15 ? "text-amber-400" : "text-emerald-400";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Scan Report</p>
          <h1 className="mt-1 text-2xl font-bold text-white">{scan.target}</h1>
          <p className="mt-1 text-sm text-slate-400">
            {formatDate(scan.createdAt)} · <StatusBadge status={scan.status} /> · Authorized by {scan.authorizedBy}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className={`text-3xl font-bold ${riskColor}`}>{scan.riskScore}</p>
            <p className="text-xs text-slate-500">Risk Score / 100</p>
          </div>
          <EscalateScanButton payload={buildIncidentFromScan(scan)} />
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
          <AlertTriangle className="h-4 w-4 text-amber-400" /> Key Findings
        </h2>
        <ul className="space-y-2 text-sm text-slate-300">
          {findings.map((f, i) => (
            <li key={i} className="flex items-start gap-2 rounded-lg bg-white/[0.02] px-3 py-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
              {f}
            </li>
          ))}
        </ul>
      </div>

      {web?.botChallenge && (
        <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4 text-sm text-sky-200">
          This site answers automated clients with a JavaScript bot check (common on free hosting such as InfinityFree).
          The header results below describe that challenge response, and file-exposure probing was skipped because every
          path returns the same check page.
        </div>
      )}

      {vt && <VirusTotalPanel scanId={scan.id} report={vt} />}
      {!vt && canUseVt && scan.scanType !== "network" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-400">
          This scan has no VirusTotal analysis yet. Run a new scan of type Full or VirusTotal to add one.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {ports.length > 0 && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Network className="h-4 w-4 text-emerald-400" /> Port Scan ({openPorts.length} open / {ports.length} checked)
            </h2>
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-[#0b1120]">
                  <tr className="text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2">Port</th>
                    <th className="pb-2">Service</th>
                    <th className="pb-2">State</th>
                  </tr>
                </thead>
                <tbody>
                  {ports.map((p) => (
                    <tr key={p.port} className="border-t border-white/5">
                      <td className="py-1.5 text-slate-300">{p.port}</td>
                      <td className="py-1.5 text-slate-400">{p.service}</td>
                      <td className="py-1.5">
                        {p.state === "open" ? (
                          <span className="inline-flex items-center gap-1 text-rose-400"><XCircle className="h-3.5 w-3.5" /> open</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" /> {p.state}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {web && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Globe className="h-4 w-4 text-sky-400" /> Web Security Headers
            </h2>
            {web.error ? (
              <p className="text-sm text-rose-400">{web.error}</p>
            ) : (
              <div className="space-y-2 text-sm">
                {web.headers.map((h) => (
                  <div key={h.header} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-2">
                    <div>
                      <p className="font-mono text-xs text-slate-300">{h.header}</p>
                      <p className="text-xs text-slate-500">{h.advice}</p>
                    </div>
                    {h.present ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {web?.tls && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">TLS / SSL Certificate</h2>
            {web.tls.valid ? (
              <dl className="space-y-1.5 text-sm text-slate-300">
                <div className="flex justify-between"><dt className="text-slate-500">Issuer</dt><dd>{web.tls.issuer}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Subject</dt><dd>{web.tls.subject}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Protocol</dt><dd>{web.tls.protocol}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Expires</dt><dd>{web.tls.validTo}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Days remaining</dt><dd>{web.tls.daysRemaining}</dd></div>
              </dl>
            ) : (
              <p className="text-sm text-rose-400">{web.tls.error ?? "Invalid certificate"}</p>
            )}
          </div>
        )}

        {dnsInfo && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">DNS Posture</h2>
            <dl className="space-y-1.5 text-sm text-slate-300">
              <div className="flex justify-between"><dt className="text-slate-500">A records</dt><dd>{dnsInfo.a.join(", ") || "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">MX records</dt><dd>{dnsInfo.mx.join(", ") || "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">SPF</dt><dd>{dnsInfo.hasSpf ? "✅ Present" : "❌ Missing"}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">DMARC</dt><dd>{dnsInfo.hasDmarc ? "✅ Present" : "❌ Missing"}</dd></div>
            </dl>
          </div>
        )}

        {web && web.exposedPaths.length > 0 && (
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-rose-300">
              <ShieldQuestion className="h-4 w-4" /> Exposed Paths
            </h2>
            <ul className="space-y-1.5 text-sm text-rose-200">
              {web.exposedPaths.map((p) => (
                <li key={p.path} className="font-mono">{p.path} — HTTP {p.status}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
