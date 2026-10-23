"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileWarning, Loader2 } from "lucide-react";

export default function EscalateScanButton({ target, summary, riskScore }: { target: string; summary: string; riskScore: number }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function escalate() {
    setLoading(true);
    try {
      const severity = riskScore >= 70 ? "critical" : riskScore >= 40 ? "high" : riskScore >= 15 ? "medium" : "low";
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Vulnerability findings on ${target}`,
          description: summary,
          severity,
          category: "vulnerability",
          affectedAssets: target,
          source: "scanner",
        }),
      });
      const data = await res.json();
      if (res.ok) router.push(`/dashboard/incidents/${data.incident.id}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={escalate}
      disabled={loading}
      className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileWarning className="h-4 w-4" />}
      Escalate to Incident
    </button>
  );
}
