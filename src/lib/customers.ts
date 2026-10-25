import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { customers, scans } from "@/db/schema";
import { vtEngineCount, type VtReport } from "@/lib/virustotal";

// ---------------------------------------------------------------------------
// Input validation. Fields are optional here on purpose (no defaults) so that a
// PATCH only changes what was sent; the create route fills the blanks itself.
// ---------------------------------------------------------------------------
export const CUSTOMER_STATUSES = ["active", "prospect", "inactive"] as const;

export const customerFields = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  domain: z.string().trim().max(253).optional(),
  contactName: z.string().trim().max(120).optional(),
  contactEmail: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address")
    .optional(),
  industry: z.string().trim().max(80).optional(),
  status: z.enum(CUSTOMER_STATUSES).optional(),
  notes: z.string().trim().max(4000).optional(),
});

export const customerPatchFields = customerFields.partial();

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}

/** Parse an id from a URL segment. Returns null when it is not a positive integer. */
export function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ---------------------------------------------------------------------------
// VirusTotal verdict for one scan's stored results (shown in tables).
// ---------------------------------------------------------------------------
export type VtTone = "bad" | "warn" | "good" | "none";

export function vtVerdict(results: unknown): { label: string; tone: VtTone } {
  const vt = (results as { vt?: VtReport | null } | null | undefined)?.vt;
  if (!vt) return { label: "Not checked", tone: "none" };
  if (vt.status === "error") return { label: "Unavailable", tone: "none" };
  if (vt.status === "queued" || !vt.stats) return { label: "Pending", tone: "none" };
  const total = vtEngineCount(vt.stats);
  if (vt.stats.malicious > 0) return { label: `${vt.stats.malicious}/${total} flagged`, tone: "bad" };
  if (vt.stats.suspicious > 0) return { label: `${vt.stats.suspicious}/${total} suspicious`, tone: "warn" };
  return { label: `0/${total} clean`, tone: "good" };
}

export const vtToneClass: Record<VtTone, string> = {
  bad: "text-rose-400",
  warn: "text-amber-400",
  good: "text-emerald-400",
  none: "text-slate-500",
};

export function riskClass(score: number): string {
  return score >= 70 ? "text-rose-400" : score >= 40 ? "text-orange-400" : score >= 15 ? "text-amber-400" : "text-emerald-400";
}

// ---------------------------------------------------------------------------
// Customer list with per-customer scan statistics (one extra grouped query).
// ---------------------------------------------------------------------------
export async function listCustomersWithStats(userId: number) {
  const rows = await db
    .select()
    .from(customers)
    .where(eq(customers.userId, userId))
    .orderBy(desc(customers.createdAt));

  const stats = await db
    .select({
      customerId: scans.customerId,
      scanCount: sql<number>`count(*)::int`,
      maxRisk: sql<number>`coalesce(max(${scans.riskScore}), 0)::int`,
      vtFlagged: sql<number>`coalesce(max((${scans.results}->'vt'->'stats'->>'malicious')::int), 0)::int`,
      lastScanAt: sql<Date | null>`max(${scans.createdAt})`.mapWith(scans.createdAt),
    })
    .from(scans)
    .where(and(eq(scans.userId, userId), isNotNull(scans.customerId)))
    .groupBy(scans.customerId);

  const byCustomer = new Map(stats.map((s) => [s.customerId, s] as const));
  return rows.map((c) => {
    const s = byCustomer.get(c.id);
    return {
      ...c,
      scanCount: s?.scanCount ?? 0,
      maxRisk: s?.maxRisk ?? 0,
      vtFlagged: s?.vtFlagged ?? 0,
      lastScanAt: s?.lastScanAt ?? null,
    };
  });
}
