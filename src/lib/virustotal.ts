import net from "node:net";

// ---------------------------------------------------------------------------
// VirusTotal v3 integration.
//
// Works like the VirusTotal search box: give it a URL, a domain, an IP address
// or a file hash (MD5 / SHA-1 / SHA-256) and it returns the multi-engine verdict
// ("X / 93 security vendors flagged this"), per-vendor results, categories,
// reputation and indicator-specific details.
//
// Needs the VT_API_KEY environment variable (free key: virustotal.com > profile
// > API key). The key is only ever used on the server and never sent to the
// browser. The free tier allows 4 requests/minute and 500/day.
//
// Note: submitting a URL to VirusTotal makes that URL visible to VirusTotal
// and its community, exactly like using the website.
// ---------------------------------------------------------------------------

const VT_API = "https://www.virustotal.com/api/v3";
const VT_GUI = "https://www.virustotal.com/gui";

export type VtKind = "url" | "domain" | "ip" | "file";

export type VtStats = {
  malicious: number;
  suspicious: number;
  harmless: number;
  undetected: number;
  timeout: number;
};

export type VtVendor = {
  engine: string;
  category: string; // malicious | suspicious | harmless | undetected | timeout | type-unsupported
  result: string | null;
};

export type VtReport = {
  kind: VtKind;
  indicator: string;
  /** completed = verdict available; queued = submitted but VirusTotal is still analysing; error = could not query */
  status: "completed" | "queued" | "error";
  stats?: VtStats;
  vendors?: VtVendor[];
  reputation?: number;
  categories?: string[];
  tags?: string[];
  lastAnalysis?: string; // ISO date
  analysisId?: string; // URL scans only
  permalink: string;
  details?: { label: string; value: string }[];
  error?: string;
  fetchedAt: string;
};

export function vtConfigured(): boolean {
  return Boolean(process.env.VT_API_KEY && process.env.VT_API_KEY.trim());
}

/** Decide what kind of indicator the user typed, the same way the VirusTotal search box does. */
export function classifyIndicator(input: string): { kind: VtKind; value: string } {
  const value = input.trim();
  if (/^([a-f0-9]{32}|[a-f0-9]{40}|[a-f0-9]{64})$/i.test(value)) return { kind: "file", value: value.toLowerCase() };
  if (net.isIP(value)) return { kind: "ip", value };
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value) || value.includes("/")) {
    return { kind: "url", value: /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `http://${value}` };
  }
  return { kind: "domain", value: value.toLowerCase().replace(/\.$/, "") };
}

export function isHashTarget(input: string): boolean {
  return classifyIndicator(input).kind === "file";
}

function urlId(url: string): string {
  return Buffer.from(url).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function permalink(kind: VtKind, value: string): string {
  switch (kind) {
    case "url":
      return `${VT_GUI}/url/${urlId(value)}`;
    case "domain":
      return `${VT_GUI}/domain/${encodeURIComponent(value)}`;
    case "ip":
      return `${VT_GUI}/ip-address/${encodeURIComponent(value)}`;
    case "file":
      return `${VT_GUI}/file/${encodeURIComponent(value)}`;
  }
}

class VtError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

/** Returns parsed JSON, or null for 404. Throws VtError for everything else. */
async function vtFetch(path: string, init: RequestInit = {}, timeoutMs = 8000): Promise<Json | null> {
  const key = process.env.VT_API_KEY?.trim();
  if (!key) throw new VtError("VirusTotal is not configured. Set the VT_API_KEY environment variable.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${VT_API}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { "x-apikey": key, accept: "application/json", ...(init.headers ?? {}) },
    });
    if (res.status === 404) return null;
    if (res.status === 401 || res.status === 403) throw new VtError("VirusTotal rejected the API key (check VT_API_KEY).", res.status);
    if (res.status === 429) {
      throw new VtError("VirusTotal rate limit reached (free keys allow 4 requests per minute). Try again shortly.", 429);
    }
    if (!res.ok) throw new VtError(`VirusTotal returned HTTP ${res.status}.`, res.status);
    return await res.json();
  } catch (err) {
    if (err instanceof VtError) throw err;
    if (err instanceof Error && err.name === "AbortError") throw new VtError("VirusTotal did not respond in time.");
    throw new VtError(err instanceof Error ? err.message : "VirusTotal request failed.");
  } finally {
    clearTimeout(timer);
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function toStats(raw: Json): VtStats {
  return {
    malicious: Number(raw?.malicious ?? 0),
    suspicious: Number(raw?.suspicious ?? 0),
    harmless: Number(raw?.harmless ?? 0),
    undetected: Number(raw?.undetected ?? 0),
    timeout: Number(raw?.timeout ?? 0),
  };
}

const CATEGORY_ORDER: Record<string, number> = { malicious: 0, suspicious: 1, harmless: 2, undetected: 3 };

function toVendors(raw: Json): VtVendor[] {
  if (!raw || typeof raw !== "object") return [];
  const out: VtVendor[] = Object.entries(raw as Record<string, Json>).map(([name, v]) => ({
    engine: String(v?.engine_name ?? name),
    category: String(v?.category ?? "undetected"),
    result: v?.result ? String(v.result) : null,
  }));
  return out.sort(
    (a, b) =>
      (CATEGORY_ORDER[a.category] ?? 4) - (CATEGORY_ORDER[b.category] ?? 4) || a.engine.localeCompare(b.engine)
  );
}

function iso(epochSeconds: unknown): string | undefined {
  const n = Number(epochSeconds);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : undefined;
}

function categoriesOf(raw: Json): string[] {
  if (!raw || typeof raw !== "object") return [];
  return Array.from(new Set(Object.values(raw as Record<string, unknown>).map(String)));
}

function reportFromObject(kind: VtKind, indicator: string, obj: Json): VtReport {
  const a = obj?.attributes ?? {};
  const details: { label: string; value: string }[] = [];
  const add = (label: string, value: unknown) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") details.push({ label, value: String(value) });
  };

  if (kind === "domain") {
    add("Registrar", a.registrar);
    add("Created", iso(a.creation_date)?.slice(0, 10));
    add("TLD", a.tld);
    add("Last DNS records", Array.isArray(a.last_dns_records) ? a.last_dns_records.slice(0, 4).map((r: Json) => `${r.type} ${r.value}`).join(", ") : undefined);
  } else if (kind === "ip") {
    add("Owner (AS)", a.as_owner);
    add("ASN", a.asn);
    add("Country", a.country);
    add("Network", a.network);
  } else if (kind === "file") {
    add("Name", a.meaningful_name);
    add("Type", a.type_description);
    add("Size", a.size ? `${a.size} bytes` : undefined);
    add("SHA-256", a.sha256);
    add("SHA-1", a.sha1);
    add("MD5", a.md5);
    add("Threat label", a.popular_threat_classification?.suggested_threat_label);
  } else if (kind === "url") {
    add("Final URL", a.last_final_url);
    add("HTTP status", a.last_http_response_code);
    add("Title", a.title);
    add("Times submitted", a.times_submitted);
  }

  const results = a.last_analysis_results;
  return {
    kind,
    indicator,
    status: "completed",
    stats: toStats(a.last_analysis_stats),
    vendors: toVendors(results),
    reputation: typeof a.reputation === "number" ? a.reputation : undefined,
    categories: categoriesOf(a.categories),
    tags: Array.isArray(a.tags) ? a.tags.map(String).slice(0, 12) : [],
    lastAnalysis: iso(a.last_analysis_date),
    permalink: permalink(kind, indicator),
    details,
    fetchedAt: new Date().toISOString(),
  };
}

function errorReport(kind: VtKind, indicator: string, message: string): VtReport {
  return { kind, indicator, status: "error", error: message, permalink: permalink(kind, indicator), fetchedAt: new Date().toISOString() };
}

/** Poll a URL analysis until it completes or the time budget runs out. */
async function pollAnalysis(
  indicator: string,
  analysisId: string,
  budgetMs: number
): Promise<VtReport> {
  const started = Date.now();
  let delay = 2500;
  for (;;) {
    const res = await vtFetch(`/analyses/${encodeURIComponent(analysisId)}`);
    const a = res?.data?.attributes;
    if (a?.status === "completed") {
      const vendors = toVendors(a.results);
      let rest: Partial<VtReport> = {};
      try {
        // Categories, reputation and page details live on the URL object itself (best effort).
        const full = await vtFetch(`/urls/${urlId(indicator)}`);
        if (full?.data) rest = reportFromObject("url", indicator, full.data);
      } catch {
        /* optional extras; the verdict below is what matters */
      }
      return {
        ...(rest as VtReport),
        kind: "url",
        indicator,
        status: "completed",
        stats: toStats(a.stats),
        vendors,
        analysisId,
        lastAnalysis: iso(a.date) ?? rest.lastAnalysis,
        permalink: permalink("url", indicator),
        fetchedAt: new Date().toISOString(),
      };
    }
    if (Date.now() - started + delay > budgetMs) {
      return {
        kind: "url",
        indicator,
        status: "queued",
        analysisId,
        permalink: permalink("url", indicator),
        fetchedAt: new Date().toISOString(),
      };
    }
    await sleep(delay);
    delay = Math.min(delay + 1500, 6000);
  }
}

/**
 * Look up (or submit and scan) an indicator on VirusTotal.
 *  - url: submits it for a fresh scan like the VirusTotal "URL" tab. A report from the last 24 hours is reused
 *    unless `reanalyze` is true.
 *  - domain / ip / file hash: returns the current VirusTotal report.
 * Never throws: failures come back as status "error".
 */
export async function virusTotalScan(
  input: string,
  opts: { reanalyze?: boolean; budgetMs?: number } = {}
): Promise<VtReport> {
  const { kind, value } = classifyIndicator(input);
  const budgetMs = opts.budgetMs ?? 14000;
  try {
    if (kind === "url") {
      if (!opts.reanalyze) {
        const existing = await vtFetch(`/urls/${urlId(value)}`);
        const when = Number(existing?.data?.attributes?.last_analysis_date ?? 0) * 1000;
        if (existing?.data && when && Date.now() - when < 24 * 60 * 60 * 1000) {
          return reportFromObject("url", value, existing.data);
        }
      }
      const submitted = await vtFetch("/urls", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ url: value }).toString(),
      });
      const analysisId: string | undefined = submitted?.data?.id;
      if (!analysisId) return errorReport(kind, value, "VirusTotal did not accept the URL for analysis.");
      return await pollAnalysis(value, analysisId, budgetMs);
    }

    const path =
      kind === "domain"
        ? `/domains/${encodeURIComponent(value)}`
        : kind === "ip"
          ? `/ip_addresses/${encodeURIComponent(value)}`
          : `/files/${encodeURIComponent(value)}`;

    if (opts.reanalyze && kind !== "file") {
      // Ask VirusTotal to refresh the verdict for domains/IPs, then read it back.
      try {
        await vtFetch(`${path}/analyse`, { method: "POST" });
        await sleep(3000);
      } catch {
        /* a refresh is optional; fall through to reading the current report */
      }
    }
    const res = await vtFetch(path);
    if (!res?.data) {
      return errorReport(
        kind,
        value,
        kind === "file"
          ? "VirusTotal has never seen this file hash. (Uploading files is not supported here.)"
          : "VirusTotal has no report for this indicator yet."
      );
    }
    return reportFromObject(kind, value, res.data);
  } catch (err) {
    return errorReport(kind, value, err instanceof Error ? err.message : "VirusTotal lookup failed.");
  }
}

/** Re-check a queued URL analysis (used by the report page's refresh button). */
export async function refreshVtReport(prev: VtReport, opts: { reanalyze?: boolean } = {}): Promise<VtReport> {
  if (opts.reanalyze) return virusTotalScan(prev.indicator, { reanalyze: true });
  if (prev.kind === "url" && prev.analysisId && prev.status !== "completed") {
    try {
      return await pollAnalysis(prev.indicator, prev.analysisId, 10000);
    } catch (err) {
      return errorReport(prev.kind, prev.indicator, err instanceof Error ? err.message : "VirusTotal lookup failed.");
    }
  }
  return virusTotalScan(prev.indicator);
}

/** Total engines that produced a verdict, the denominator VirusTotal shows ("0 / 93"). */
export function vtEngineCount(stats: VtStats | undefined): number {
  if (!stats) return 0;
  return stats.malicious + stats.suspicious + stats.harmless + stats.undetected;
}
