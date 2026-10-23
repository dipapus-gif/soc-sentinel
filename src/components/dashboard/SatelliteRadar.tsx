"use client";

import { useMemo } from "react";
import type { Scan, ThreatIntelItem } from "@/db/schema";

function hashToAngleRadius(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const angle = (hash % 360) * (Math.PI / 180);
  const radius = 18 + (hash % 1000) / 1000 * 42; // 18% - 60% of radar radius
  return { angle, radius };
}

const SEVERITY_COLOR: Record<string, string> = {
  low: "#34d399",
  medium: "#fbbf24",
  high: "#fb923c",
  critical: "#fb7185",
  info: "#38bdf8",
};

export default function SatelliteRadar({ scans, threats }: { scans: Scan[]; threats: ThreatIntelItem[] }) {
  const blips = useMemo(() => {
    const scanBlips = scans.slice(0, 14).map((s) => {
      const { angle, radius } = hashToAngleRadius(`scan-${s.id}-${s.target}`);
      const severity = s.riskScore >= 70 ? "critical" : s.riskScore >= 40 ? "high" : s.riskScore >= 15 ? "medium" : "low";
      return { id: `scan-${s.id}`, angle, radius, label: s.target, kind: "Scan", severity };
    });
    const threatBlips = threats.slice(0, 14).map((t) => {
      const { angle, radius } = hashToAngleRadius(`threat-${t.id}-${t.indicator}`);
      return { id: `threat-${t.id}`, angle, radius, label: t.indicator, kind: "Threat", severity: t.severity };
    });
    return [...scanBlips, ...threatBlips];
  }, [scans, threats]);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-xl">
      <div className="absolute inset-0 rounded-full border border-emerald-500/20" />
      <div className="absolute inset-[12%] rounded-full border border-emerald-500/15" />
      <div className="absolute inset-[30%] rounded-full border border-emerald-500/10" />
      <div className="absolute inset-[48%] rounded-full border border-emerald-500/10" />
      <div className="absolute left-1/2 top-0 h-full w-px bg-emerald-500/10" />
      <div className="absolute left-0 top-1/2 h-px w-full bg-emerald-500/10" />

      {/* rotating sweep */}
      <div className="absolute inset-0 animate-[spin_4s_linear_infinite] rounded-full" style={{ transformOrigin: "50% 50%" }}>
        <div
          className="absolute left-1/2 top-1/2 h-1/2 w-1/2 origin-top-left"
          style={{
            background: "conic-gradient(from 0deg, rgba(52,211,153,0.35), transparent 35%)",
            borderRadius: "0 100% 0 0",
          }}
        />
      </div>

      {/* satellite icon */}
      <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-emerald-500/20 ring-2 ring-emerald-400/50">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
      </div>

      {blips.map((b) => {
        const x = 50 + b.radius * Math.cos(b.angle);
        const y = 50 + b.radius * Math.sin(b.angle);
        const color = SEVERITY_COLOR[b.severity] ?? "#94a3b8";
        return (
          <div
            key={b.id}
            className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ backgroundColor: color }} />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
            </span>
            <div className="pointer-events-none absolute bottom-4 z-10 hidden whitespace-nowrap rounded-md border border-white/10 bg-[#0b1120] px-2 py-1 text-[10px] text-slate-200 shadow-lg group-hover:block">
              {b.kind}: {b.label} ({b.severity})
            </div>
          </div>
        );
      })}
    </div>
  );
}
