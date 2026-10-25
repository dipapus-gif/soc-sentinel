export type Severity = "low" | "medium" | "high" | "critical" | "info";

export const severityStyles: Record<string, string> = {
  info: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  high: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  critical: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export const statusStyles: Record<string, string> = {
  open: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  investigating: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  contained: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  eradicated: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  resolved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  queued: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  running: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  completed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  failed: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  connected: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  disconnected: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  error: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  active: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  prospect: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  inactive: "bg-slate-500/15 text-slate-300 border-slate-500/30",
};

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function relativeTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.round(diffMs / 1000);
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  return `${diffDay}d ago`;
}
