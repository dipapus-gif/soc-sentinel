import { db } from "@/db";
import { scans } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { computeRiskScore, type DnsInfo, type PortResult, type WebCheckResult } from "@/lib/scanner";
import { refreshVtReport, vtConfigured, type VtReport } from "@/lib/virustotal";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 26;

type Params = { params: Promise<{ id: string }> };

/**
 * Refresh the VirusTotal part of a scan report.
 * Body: { reanalyze?: boolean }  — true asks VirusTotal to scan the target again (like the "Reanalyze" button).
 * Without it, a still-running URL analysis is simply polled again.
 */
export async function POST(req: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!vtConfigured()) {
    return Response.json({ error: "VirusTotal is not set up yet. Open File > Settings, paste your VirusTotal key as VT_API_KEY, save, then File > Restart." }, { status: 400 });
  }
  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  const [scan] = await db.select().from(scans).where(and(eq(scans.id, Number(id)), eq(scans.userId, user.id)));
  if (!scan) return Response.json({ error: "Not found" }, { status: 404 });

  const limit = await rateLimit(`vt:${user.id}`, 40, 60 * 60);
  if (!limit.ok) return tooManyRequests(limit, "VirusTotal requests");

  const results = (scan.results ?? {}) as {
    ports?: PortResult[];
    web?: WebCheckResult | null;
    dnsInfo?: DnsInfo | null;
    vt?: VtReport | null;
  };
  // Older scans have no VirusTotal section yet; start one from the scan target.
  const previous: VtReport =
    results.vt ??
    ({ kind: "url", indicator: scan.target, status: "error", permalink: "", fetchedAt: new Date().toISOString() } as VtReport);

  const vt = await refreshVtReport(previous, { reanalyze: Boolean(body.reanalyze) || !results.vt });
  const risk = computeRiskScore({ ports: results.ports ?? [], web: results.web ?? null, dnsInfo: results.dnsInfo ?? null, vt });

  const [updated] = await db
    .update(scans)
    .set({ results: { ...results, vt }, riskScore: risk.score, summary: risk.findings.join(" | ") })
    .where(eq(scans.id, scan.id))
    .returning();

  return Response.json({ scan: updated, vt });
}
