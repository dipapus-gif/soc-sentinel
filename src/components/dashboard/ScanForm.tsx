"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Radar, ShieldCheck } from "lucide-react";

export type ScanFormCustomer = { id: number; name: string; domain: string };

export default function ScanForm({
  customers = [],
  defaultCustomerId,
}: {
  customers?: ScanFormCustomer[];
  defaultCustomerId?: number;
}) {
  const router = useRouter();
  const initialCustomer = customers.find((c) => c.id === defaultCustomerId);
  const [customerId, setCustomerId] = useState(initialCustomer ? String(initialCustomer.id) : "");
  const [target, setTarget] = useState(initialCustomer?.domain ?? "");
  const [scanType, setScanType] = useState("full");
  const [authorized, setAuthorized] = useState(false);
  const [authorizedBy, setAuthorizedBy] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (scanType !== "virustotal" && !authorized) {
      setError("You must confirm you own or are authorized to test this target.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, scanType, authorized, authorizedBy, customerId: customerId || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Scan failed to start.");
        return;
      }
      router.push(`/dashboard/scanner/${data.scan.id}`);
      router.refresh();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-center gap-2">
        <Radar className="h-5 w-5 text-emerald-400" />
        <h2 className="text-sm font-semibold text-white">Run a New Scan</h2>
      </div>
      {customers.length > 0 && (
        <div>
          <label className="text-xs font-medium text-slate-400">Customer (optional)</label>
          <select
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              const picked = customers.find((c) => String(c.id) === e.target.value);
              if (picked?.domain && !target.trim()) setTarget(picked.domain);
            }}
            className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          >
            <option value="">No customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className="text-xs font-medium text-slate-400">Target (URL, domain, IP{scanType === "virustotal" ? " or file hash" : ""})</label>
        <input
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          required
          placeholder={scanType === "virustotal" ? "https://example.com/page, example.com, 203.0.113.10 or a SHA-256" : "example.com or 203.0.113.10"}
          className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-400">Scan type</label>
        <select
          value={scanType}
          onChange={(e) => setScanType(e.target.value)}
          className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
        >
          <option value="full">Full (network + web + DNS + VirusTotal)</option>
          <option value="virustotal">VirusTotal only (URL / domain / IP / file hash)</option>
          <option value="network">Network only (port scan)</option>
          <option value="web">Web only (headers/TLS/DNS)</option>
        </select>
      </div>
      <div>
        <label className="text-xs font-medium text-slate-400">Your name / authorization reference</label>
        <input
          value={authorizedBy}
          onChange={(e) => setAuthorizedBy(e.target.value)}
          placeholder="e.g. Jane Doe — internal pentest #PT-2024-11"
          className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>
      {scanType === "virustotal" ? (
        <p className="rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-sky-200">
          VirusTotal checks the target with 90+ security engines, like virustotal.com. Nothing is scanned from this server.
          Submitting a URL makes it visible to VirusTotal and its community.
        </p>
      ) : (
      <label className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">
        <input
          type="checkbox"
          checked={authorized}
          onChange={(e) => setAuthorized(e.target.checked)}
          className="mt-0.5"
        />
        <span>
          I confirm I own this target or have explicit written authorization to perform security testing
          against it. Scans perform only safe, non-destructive checks (TCP reachability, HTTP headers, TLS,
          DNS).
        </span>
      </label>
      )}
      {error && <p className="text-xs text-rose-400">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
        {loading ? "Scanning…" : "Start Scan"}
      </button>
    </form>
  );
}
