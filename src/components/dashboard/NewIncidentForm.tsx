"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ALL_TECHNIQUES } from "@/lib/mitre";
import { Loader2, Plus } from "lucide-react";

const CATEGORIES = ["phishing", "malware", "unauthorized-access", "ddos", "data-breach", "insider-threat", "vulnerability", "other"];

export default function NewIncidentForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    title: "",
    description: "",
    severity: "medium",
    category: "other",
    affectedAssets: "",
    assignedTo: "",
    reportedBy: "",
  });
  const [mitre, setMitre] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleMitre(id: string) {
    setMitre((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, mitreTechniques: mitre }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create incident.");
        return;
      }
      router.push(`/dashboard/incidents/${data.incident.id}`);
    } catch {
      setError("Network error — please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-slate-400">Title</label>
          <input
            value={form.title}
            onChange={(e) => update("title", e.target.value)}
            placeholder="e.g. Suspicious login from unrecognized device"
            className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-slate-400">Description</label>
          <textarea
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
            rows={4}
            placeholder="What happened, how it was detected, impact so far..."
            className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-400">Severity</label>
          <select
            value={form.severity}
            onChange={(e) => update("severity", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          >
            {["low", "medium", "high", "critical"].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-slate-400">Category</label>
          <select
            value={form.category}
            onChange={(e) => update("category", e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c.replace("-", " ")}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-slate-400">Affected assets</label>
          <input
            value={form.affectedAssets}
            onChange={(e) => update("affectedAssets", e.target.value)}
            placeholder="hostnames, IPs, systems"
            className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-400">Assigned to</label>
          <input
            value={form.assignedTo}
            onChange={(e) => update("assignedTo", e.target.value)}
            placeholder="Analyst name"
            className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-slate-400">Reported by</label>
          <input
            value={form.reportedBy}
            onChange={(e) => update("reportedBy", e.target.value)}
            placeholder="Your name"
            className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-slate-400">MITRE ATT&CK Techniques (optional)</label>
        <div className="mt-2 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-white/10 bg-white/5 p-2">
          {ALL_TECHNIQUES.map((t) => (
            <button
              type="button"
              key={t.id}
              onClick={() => toggleMitre(t.id)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                mitre.includes(t.id)
                  ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                  : "border-white/10 text-slate-400 hover:border-white/30"
              }`}
            >
              {t.id} {t.name}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-rose-400">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        Create Incident Report
      </button>
    </form>
  );
}
