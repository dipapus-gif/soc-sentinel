import { db } from "@/db";
import { customers, scans } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { checkDns, checkWebSecurity, computeRiskScore, scanPorts } from "@/lib/scanner";
import { assertPublicHost } from "@/lib/netguard";
import { isHashTarget, virusTotalScan, vtConfigured } from "@/lib/virustotal";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 26;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const rows = await db.select().from(scans).where(eq(scans.userId, user.id)).orderBy(desc(scans.createdAt)).limit(50);
  return Response.json({ scans: rows });
}

function normalizeHost(input: string): { hostname: string; url: string } {
  const trimmed = input.trim();
  try {
    const url = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    return { hostname: url.hostname, url: url.toString() };
  } catch {
    return { hostname: trimmed, url: `https://${trimmed}` };
  }
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const target = typeof body.target === "string" ? body.target.trim().slice(0, 253) : "";
  const requestedType =
    body.scanType === "network" || body.scanType === "web" || body.scanType === "virustotal" ? body.scanType : "full";
  // A file hash can only be looked up on VirusTotal; there is nothing to port-scan.
  const scanType = target && isHashTarget(target) ? "virustotal" : requestedType;
  const authorizedBy = typeof body.authorizedBy === "string" && body.authorizedBy.trim() ? body.authorizedBy.trim() : "";

  if (!target) return Response.json({ error: "Target is required" }, { status: 400 });
  if (scanType === "virustotal" && !vtConfigured()) {
    return Response.json(
      { error: "VirusTotal is not set up yet. Open File > Settings, paste your VirusTotal key as VT_API_KEY, save, then File > Restart." },
      { status: 400 }
    );
  }
  // VirusTotal lookups are performed by VirusTotal, not by this server, so they need no authorization tick.
  if (scanType !== "virustotal" && !body.authorized) {
    return Response.json(
      { error: "You must confirm you are authorized to scan this target." },
      { status: 400 }
    );
  }

  try {
    if (scanType !== "virustotal") await assertPublicHost(normalizeHost(target).hostname);
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Target not allowed." }, { status: 400 });
  }

  // Optional: attach the scan to one of this user's customers.
  let customerId: number | null = null;
  if (body.customerId !== undefined && body.customerId !== null && body.customerId !== "") {
    const requested = Number(body.customerId);
    if (!Number.isInteger(requested) || requested <= 0) {
      return Response.json({ error: "Invalid customer." }, { status: 400 });
    }
    const [owned] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, requested), eq(customers.userId, user.id)));
    if (!owned) return Response.json({ error: "Customer not found." }, { status: 400 });
    customerId = owned.id;
  }

  // Scans send real network traffic from this server, so cap how many each account can start.
  const limit = await rateLimit(`scan:${user.id}`, 20, 60 * 60);
  if (!limit.ok) return tooManyRequests(limit, "scans");

  const [scan] = await db
    .insert(scans)
    .values({ userId: user.id, customerId, target, scanType, status: "running", authorizedBy: authorizedBy || user.email })
    .returning();

  try {
    const { hostname } = normalizeHost(target);
    const runLocal = scanType !== "virustotal";
    const runVt = scanType === "virustotal" || ((scanType === "full" || scanType === "web") && vtConfigured());

    const [ports, web, dnsInfo, vt] = await Promise.all([
      runLocal && scanType !== "web" ? scanPorts(hostname) : Promise.resolve([]),
      runLocal && scanType !== "network" ? checkWebSecurity(target) : Promise.resolve(null),
      runLocal && scanType !== "network" ? checkDns(hostname) : Promise.resolve(null),
      runVt ? virusTotalScan(target) : Promise.resolve(null),
    ]);

    const risk = computeRiskScore({ ports, web, dnsInfo, vt });

    const results = { ports, web, dnsInfo, vt, hostname };

    const [updated] = await db
      .update(scans)
      .set({
        status: "completed",
        riskScore: risk.score,
        summary: risk.findings.join(" | "),
        results,
        completedAt: new Date(),
      })
      .where(eq(scans.id, scan.id))
      .returning();

    return Response.json({ scan: updated, risk });
  } catch (err) {
    const [updated] = await db
      .update(scans)
      .set({
        status: "failed",
        summary: err instanceof Error ? err.message : "Scan failed",
        completedAt: new Date(),
      })
      .where(eq(scans.id, scan.id))
      .returning();
    return Response.json({ scan: updated }, { status: 200 });
  }
}
