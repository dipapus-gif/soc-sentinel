"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertOctagon, CheckCircle2, ExternalLink, HelpCircle, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import type { VtReport, VtVendor } from "@/lib/virustotal";

function engineTotal(s: VtReport["stats"]) {
  return s ? s.malicious + s.suspicious + s.harmless + s.undetected : 0;
}

function VendorRow({ v }: { v: VtVendor }) {
  const bad = v.category === "malicious";
  const warn = v.category === "suspicious";
  const unknown = v.category === "timeout" || v.category === "type-unsupported";
  const clean = v.category === "harmless" || v.category === "undetected";
  const label = bad ? v.result || "Malicious" : warn ? v.result || "Suspicious" : v.category === "harmless" ? "Clean" : v.category === "undetected" ? "Unrated" : v.category === "timeout" ? "Timed out" : "Unsupported";
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/5 px-4 py-2.5 text-sm">
      <span className="truncate text-slate-200">{v.engine}</span>
      <span
        className={`inline-flex shrink-0 items-center gap-1.5 ${
          bad ? "text-rose-400" : warn ? "text-amber-400" : unknown ? "text-slate-500" : clean ? "text-emerald-400" : "text-slate-400"
        }`}
      >
        {bad ? <AlertOctagon className="h-4 w-4" /> : warn ? <ShieldAlert className="h-4 w-4" /> : unknown ? <HelpCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
        {label}
      </span>
    </div>
  );
}

function Ring({ flagged, total }: { flagged: number; total: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const frac = total > 0 ? Math.min(1, flagged / total) : 0;
  const color = flagged === 0 ? "#34d399" : flagged < 3 ? "#fbbf24" : "#fb7185";
  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - (flagged === 0 ? 1 : Math.max(frac, 0.04)))}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-white">{flagged}</span>
        <span className="text-xs text-slate-400">/ {total}</span>
      </div>
    </div>
  );
}

export default function VirusTotalPanel({ scanId, report }: { scanId: number; report: VtReport }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"refresh" | "reanalyze" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"detection" | "details">("detection");

  async function run(reanalyze: boolean) {
    setBusy(reanalyze ? "reanalyze" : "refresh");
    setError(null);
    try {
      const res = await fetch(`/api/scans/${scanId}/virustotal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reanalyze }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || "VirusTotal request failed.");
      else router.refresh();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(null);
    }
  }

  const stats = report.stats;
  const total = engineTotal(stats);
  const flagged = (stats?.malicious ?? 0) + (stats?.suspicious ?? 0);
  const vendors = report.vendors ?? [];

  const verdict =
    report.status !== "completed"
      ? null
      : (stats?.malicious ?? 0) > 0
        ? { text: `${stats?.malicious} security vendor${stats?.malicious === 1 ? "" : "s"} flagged this ${report.kind} as malicious`, cls: "text-rose-300" }
        : (stats?.suspicious ?? 0) > 0
          ? { text: `${stats?.suspicious} security vendor${stats?.suspicious === 1 ? "" : "s"} flagged this ${report.kind} as suspicious`, cls: "text-amber-300" }
          : { text: `No security vendors flagged this ${report.kind} as malicious`, cls: "text-emerald-300" };

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-white">VirusTotal Analysis</h2>
          <p className="mt-0.5 break-all text-xs text-slate-500">
            {report.kind.toUpperCase()} · {report.indicator}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => run(report.status === "completed")}
            disabled={busy !== null}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {report.status === "completed" ? "Reanalyze" : "Refresh"}
          </button>
          {report.permalink && (
            <a
              href={report.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5"
            >
              <ExternalLink className="h-3.5 w-3.5" /> View on VirusTotal
            </a>
          )}
        </div>
      </div>

      {error && <p className="px-5 pt-3 text-xs text-rose-400">{error}</p>}

      {report.status === "error" && (
        <p className="px-5 py-6 text-sm text-amber-300">{report.error ?? "VirusTotal lookup failed."}</p>
      )}

      {report.status === "queued" && (
        <div className="flex items-center gap-3 px-5 py-6 text-sm text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          Submitted to VirusTotal — the engines are still scanning. Press Refresh in a few seconds.
        </div>
      )}

      {report.status === "completed" && stats && (
        <>
          <div className="flex flex-col gap-5 px-5 py-5 sm:flex-row sm:items-center">
            <Ring flagged={flagged} total={total} />
            <div className="min-w-0 flex-1 space-y-2">
              {verdict && <p className={`text-base font-semibold ${verdict.cls}`}>{verdict.text}</p>}
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
                <span>Malicious: <b className="text-rose-300">{stats.malicious}</b></span>
                <span>Suspicious: <b className="text-amber-300">{stats.suspicious}</b></span>
                <span>Clean: <b className="text-emerald-300">{stats.harmless}</b></span>
                <span>Unrated: <b className="text-slate-300">{stats.undetected}</b></span>
                {stats.timeout > 0 && <span>Timed out: <b className="text-slate-300">{stats.timeout}</b></span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(report.categories ?? []).map((c) => (
                  <span key={c} className="rounded-md bg-sky-500/10 px-2 py-0.5 text-xs text-sky-300">{c}</span>
                ))}
                {(report.tags ?? []).map((t) => (
                  <span key={t} className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-slate-300">{t}</span>
                ))}
              </div>
              <p className="text-xs text-slate-500">
                {report.lastAnalysis ? `Last analysed ${new Date(report.lastAnalysis).toUTCString()}` : null}
                {typeof report.reputation === "number" ? ` · Community reputation ${report.reputation}` : null}
              </p>
            </div>
          </div>

          <div className="flex gap-6 border-b border-white/10 px-5 text-xs font-semibold uppercase tracking-wide">
            {(["detection", "details"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`-mb-px border-b-2 py-2.5 ${tab === t ? "border-emerald-400 text-emerald-300" : "border-transparent text-slate-500 hover:text-slate-300"}`}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === "detection" ? (
            <div>
              <p className="px-5 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Security vendors&apos; analysis</p>
              {vendors.length === 0 ? (
                <p className="px-5 py-4 text-sm text-slate-500">Per-vendor results are not available for this report.</p>
              ) : (
                <div className="mt-2 grid grid-cols-1 lg:grid-cols-2 lg:[&>*:nth-child(odd)]:border-r lg:[&>*:nth-child(odd)]:border-white/5">
                  {vendors.map((v) => (
                    <VendorRow key={v.engine} v={v} />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <dl className="divide-y divide-white/5 px-5 py-2 text-sm">
              {(report.details ?? []).length === 0 && <p className="py-3 text-slate-500">No additional details.</p>}
              {(report.details ?? []).map((d) => (
                <div key={d.label} className="flex justify-between gap-6 py-2.5">
                  <dt className="shrink-0 text-slate-500">{d.label}</dt>
                  <dd className="break-all text-right text-slate-200">{d.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
    </div>
  );
}
