"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SiemAlert, SiemIntegration } from "@/db/schema";
import { SeverityBadge, StatusBadge } from "@/components/ui/Badge";
import { relativeTime } from "@/lib/format";
import { Loader2, Plug, Plus, RefreshCcw, Trash2, FileWarning } from "lucide-react";

type SanitizedIntegration = Omit<SiemIntegration, "apiKey"> & { apiKey: string };

export default function SiemWorkspace({
  initialIntegrations,
  initialAlerts,
}: {
  initialIntegrations: SanitizedIntegration[];
  initialAlerts: SiemAlert[];
}) {
  const router = useRouter();
  const [integrations, setIntegrations] = useState(initialIntegrations);
  const [alerts, setAlerts] = useState(initialAlerts);
  const [form, setForm] = useState({ name: "", platform: "splunk", endpointUrl: "", apiKey: "" });
  const [creating, setCreating] = useState(false);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [escalating, setEscalating] = useState<number | null>(null);

  async function createIntegration(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/siem/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok) {
        setIntegrations((prev) => [{ ...data.integration, apiKey: "" }, ...prev]);
        setForm({ name: "", platform: "splunk", endpointUrl: "", apiKey: "" });
      }
    } finally {
      setCreating(false);
    }
  }

  async function testConnection(id: number) {
    setTestingId(id);
    try {
      const res = await fetch(`/api/siem/integrations/${id}/test`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setIntegrations((prev) => prev.map((i) => (i.id === id ? { ...i, status: data.integration.status, lastSyncAt: data.integration.lastSyncAt } : i)));
      }
    } finally {
      setTestingId(null);
    }
  }

  async function removeIntegration(id: number) {
    await fetch(`/api/siem/integrations/${id}`, { method: "DELETE" });
    setIntegrations((prev) => prev.filter((i) => i.id !== id));
  }

  async function syncAlerts(integrationId?: number) {
    setSyncing(true);
    try {
      const res = await fetch("/api/siem/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ integrationId: integrationId ?? null, count: 5 }),
      });
      const data = await res.json();
      if (res.ok) setAlerts((prev) => [...data.alerts, ...prev]);
    } finally {
      setSyncing(false);
    }
  }

  async function escalate(id: number) {
    setEscalating(id);
    try {
      const res = await fetch(`/api/siem/alerts/${id}/escalate`, { method: "POST" });
      const data = await res.json();
      if (res.ok) router.push(`/dashboard/incidents/${data.incident.id}`);
    } finally {
      setEscalating(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form onSubmit={createIntegration} className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5 lg:col-span-1">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white"><Plug className="h-4 w-4 text-emerald-400" /> Connect a SIEM</h2>
          <input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Connection name (e.g. Prod Splunk)"
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <select
            value={form.platform}
            onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          >
            <option value="splunk">Splunk</option>
            <option value="wazuh">Wazuh</option>
            <option value="elastic">Elastic / ELK</option>
            <option value="sentinel">Microsoft Sentinel</option>
            <option value="other">Other</option>
          </select>
          <input
            value={form.endpointUrl}
            onChange={(e) => setForm((f) => ({ ...f, endpointUrl: e.target.value }))}
            placeholder="https://splunk.company.com:8089"
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <input
            value={form.apiKey}
            onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
            placeholder="API token / HEC token"
            type="password"
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={creating}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Add Integration
          </button>
          <p className="text-[11px] text-slate-500">
            Works with Splunk HTTP Event Collector / REST API and Wazuh Indexer / Manager API endpoints. Credentials are stored for this demo environment only.
          </p>
        </form>

        <div className="space-y-3 lg:col-span-2">
          {integrations.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-white">{i.name}</p>
                  <StatusBadge status={i.status} />
                </div>
                <p className="mt-1 text-xs capitalize text-slate-400">{i.platform} · {i.endpointUrl || "no endpoint set"}</p>
                <p className="text-[11px] text-slate-600">Last sync: {i.lastSyncAt ? relativeTime(i.lastSyncAt) : "never"}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => testConnection(i.id)}
                  disabled={testingId === i.id}
                  className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5"
                >
                  {testingId === i.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plug className="h-3.5 w-3.5" />}
                  Test
                </button>
                <button
                  onClick={() => syncAlerts(i.id)}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/10"
                >
                  <RefreshCcw className="h-3.5 w-3.5" /> Sync Alerts
                </button>
                <button onClick={() => removeIntegration(i.id)} className="text-slate-500 hover:text-rose-400">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
          {integrations.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-500">
              No SIEM integrations yet. Add Splunk or Wazuh to start syncing alerts.
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Ingested Alerts</h2>
          <button
            onClick={() => syncAlerts()}
            disabled={syncing}
            className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 disabled:opacity-50"
          >
            {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCcw className="h-3.5 w-3.5" />}
            Simulate Sync
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-2 py-2">Alert</th>
                <th className="px-2 py-2">Severity</th>
                <th className="px-2 py-2">Source → Dest</th>
                <th className="px-2 py-2">Rule</th>
                <th className="px-2 py-2">MITRE</th>
                <th className="px-2 py-2">Received</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a.id} className="border-b border-white/5 last:border-0">
                  <td className="px-2 py-2.5 text-slate-200">{a.alertName}</td>
                  <td className="px-2 py-2.5"><SeverityBadge severity={a.severity} /></td>
                  <td className="px-2 py-2.5 font-mono text-xs text-slate-400">{a.sourceIp} → {a.destIp}</td>
                  <td className="px-2 py-2.5 text-slate-400">{a.ruleName}</td>
                  <td className="px-2 py-2.5 font-mono text-xs text-emerald-400">{a.mitreTechnique}</td>
                  <td className="px-2 py-2.5 text-slate-500">{relativeTime(a.receivedAt)}</td>
                  <td className="px-2 py-2.5">
                    <button
                      onClick={() => escalate(a.id)}
                      disabled={escalating === a.id}
                      className="flex items-center gap-1 rounded-md border border-rose-500/30 px-2 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/10"
                    >
                      <FileWarning className="h-3 w-3" /> Escalate
                    </button>
                  </td>
                </tr>
              ))}
              {alerts.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">No alerts yet. Sync to pull in events.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
