"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Incident, IncidentEvent } from "@/db/schema";
import { SeverityBadge, StatusBadge } from "@/components/ui/Badge";
import { findTechnique } from "@/lib/mitre";
import { formatDate } from "@/lib/format";
import { Printer, Send, Trash2 } from "lucide-react";

const STATUSES = ["open", "investigating", "contained", "eradicated", "resolved"];
const SEVERITIES = ["low", "medium", "high", "critical"];

/** Renders the structured incident text ("## " sections, "### " finding titles, "- " bullets). */
function ReportText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="mt-2 space-y-1 text-sm text-slate-300">
      {lines.map((line, i) => {
        if (line.startsWith("## ")) {
          return <h3 key={i} className="mt-5 border-b border-white/10 pb-1 text-sm font-semibold uppercase tracking-wide text-emerald-300 first:mt-0">{line.slice(3)}</h3>;
        }
        if (line.startsWith("### ")) {
          const sev = /\[(CRITICAL|HIGH|MEDIUM|LOW)\]/.exec(line)?.[1];
          const color = sev === "CRITICAL" ? "text-rose-300" : sev === "HIGH" ? "text-orange-300" : sev === "MEDIUM" ? "text-amber-300" : "text-slate-200";
          return <h4 key={i} className={`mt-3 font-semibold ${color}`}>{line.slice(4)}</h4>;
        }
        if (line.startsWith("- ")) {
          return <p key={i} className="flex gap-2 pl-2"><span className="text-slate-500">•</span><span className="break-words">{line.slice(2)}</span></p>;
        }
        if (line.trim() === "") return <div key={i} className="h-1" />;
        return <p key={i} className="break-words">{line}</p>;
      })}
    </div>
  );
}

export default function IncidentDetail({ incident, events }: { incident: Incident; events: IncidentEvent[] }) {
  const router = useRouter();
  const [status, setStatus] = useState(incident.status);
  const [severity, setSeverity] = useState(incident.severity);
  const [note, setNote] = useState("");
  const [author, setAuthor] = useState("SOC Analyst");
  const [localEvents, setLocalEvents] = useState(events);
  const [saving, setSaving] = useState(false);

  async function updateField(field: "status" | "severity", value: string) {
    setSaving(true);
    await fetch(`/api/incidents/${incident.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
    setSaving(false);
    router.refresh();
  }

  async function addNote() {
    if (!note.trim()) return;
    const res = await fetch(`/api/incidents/${incident.id}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: note, author }),
    });
    const data = await res.json();
    if (res.ok) {
      setLocalEvents((e) => [...e, data.event]);
      setNote("");
    }
  }

  async function deleteIncident() {
    if (!confirm("Delete this incident report? This cannot be undone.")) return;
    await fetch(`/api/incidents/${incident.id}`, { method: "DELETE" });
    router.push("/dashboard/incidents");
  }

  return (
    <div className="space-y-6 print:text-black">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Incident #{incident.id}</p>
          <h1 className="mt-1 text-2xl font-bold text-white">{incident.title}</h1>
          <p className="mt-1 text-sm text-slate-400">
            Reported by {incident.reportedBy} · {formatDate(incident.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
          >
            <Printer className="h-3.5 w-3.5" /> Export / Print
          </button>
          <button
            onClick={deleteIncident}
            className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs text-slate-500">Severity</p>
          <select
            value={severity}
            onChange={(e) => {
              setSeverity(e.target.value);
              updateField("severity", e.target.value);
            }}
            disabled={saving}
            className="mt-1 w-full rounded-md border border-white/10 bg-transparent py-1 text-sm text-white print:hidden"
          >
            {SEVERITIES.map((s) => (
              <option key={s} value={s} className="bg-[#0b1120]">{s}</option>
            ))}
          </select>
          <div className="mt-1 hidden print:block"><SeverityBadge severity={severity} /></div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs text-slate-500">Status</p>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              updateField("status", e.target.value);
            }}
            disabled={saving}
            className="mt-1 w-full rounded-md border border-white/10 bg-transparent py-1 text-sm text-white print:hidden"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s} className="bg-[#0b1120]">{s}</option>
            ))}
          </select>
          <div className="mt-1 hidden print:block"><StatusBadge status={status} /></div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs text-slate-500">Category</p>
          <p className="mt-1 text-sm capitalize text-slate-200">{incident.category.replace("-", " ")}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs text-slate-500">Assigned To</p>
          <p className="mt-1 text-sm text-slate-200">{incident.assignedTo}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-sm font-semibold text-white">Incident Report</h2>
        {incident.description ? (
          incident.description.includes("## ") ? (
            <ReportText text={incident.description} />
          ) : (
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{incident.description}</p>
          )
        ) : (
          <p className="mt-2 text-sm text-slate-300">No description provided.</p>
        )}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Affected Assets</p>
            <p className="mt-1 text-sm text-slate-300">{incident.affectedAssets || "—"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Source</p>
            <p className="mt-1 text-sm capitalize text-slate-300">{incident.source}</p>
          </div>
        </div>
      </div>

      {incident.mitreTechniques.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-sm font-semibold text-white">MITRE ATT&CK Techniques</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {incident.mitreTechniques.map((id) => {
              const t = findTechnique(id);
              return (
                <div key={id} className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-xs">
                  <span className="font-mono text-emerald-400">{id}</span>
                  {t && <span className="ml-1.5 text-slate-300">{t.name}</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-sm font-semibold text-white">Investigation Timeline</h2>
        <div className="mt-4 space-y-3 border-l border-white/10 pl-4">
          {localEvents.map((e) => (
            <div key={e.id} className="relative">
              <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <p className="text-xs text-slate-500">{formatDate(e.createdAt)} · {e.author}</p>
              <p className="mt-0.5 text-sm text-slate-300">{e.message}</p>
            </div>
          ))}
          {localEvents.length === 0 && <p className="text-sm text-slate-500">No timeline entries yet.</p>}
        </div>
        <div className="mt-5 flex flex-col gap-2 print:hidden sm:flex-row">
          <input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Your name"
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white sm:w-40"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addNote()}
            placeholder="Add a timeline note / investigation update…"
            className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
          />
          <button
            onClick={addNote}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Send className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </div>
    </div>
  );
}
