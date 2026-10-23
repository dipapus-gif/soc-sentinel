"use client";

import { useMemo, useState } from "react";
import type { ThreatIntelItem } from "@/db/schema";
import { SeverityBadge } from "@/components/ui/Badge";
import { relativeTime } from "@/lib/format";
import { RefreshCcw, Loader2, Search } from "lucide-react";

export default function ThreatIntelFeed({ initialItems }: { initialItems: ThreatIntelItem[] }) {
  const [items, setItems] = useState(initialItems);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetch("/api/threat-intel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: 6 }),
      });
      const data = await res.json();
      if (res.ok) setItems((prev) => [...data.items, ...prev]);
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    return items.filter((i) => {
      const matchesQuery = query ? i.indicator.toLowerCase().includes(query.toLowerCase()) || i.threatType.includes(query.toLowerCase()) : true;
      const matchesSeverity = severityFilter === "all" || i.severity === severityFilter;
      return matchesQuery && matchesSeverity;
    });
  }, [items, query, severityFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search indicator or threat type…"
            className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
        >
          <option value="all">All severities</option>
          {["low", "medium", "high", "critical"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <button
          onClick={refresh}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
          Generate Sample Indicators
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/[0.03]">
            <tr className="text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">Indicator</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Threat</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-4 py-3">Confidence</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Last Seen</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id} className="border-t border-white/5 hover:bg-white/[0.02]">
                <td className="px-4 py-2.5 font-mono text-xs text-slate-200">{item.indicator}</td>
                <td className="px-4 py-2.5 uppercase text-slate-400">{item.indicatorType}</td>
                <td className="px-4 py-2.5 capitalize text-slate-300">{item.threatType.replace("-", " ")}</td>
                <td className="px-4 py-2.5"><SeverityBadge severity={item.severity} /></td>
                <td className="px-4 py-2.5 text-slate-400">{item.confidence}%</td>
                <td className="px-4 py-2.5 text-slate-400">{item.source}</td>
                <td className="px-4 py-2.5 text-slate-500">{relativeTime(item.lastSeen)}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  No indicators match your filters. Try pulling the latest feed.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
