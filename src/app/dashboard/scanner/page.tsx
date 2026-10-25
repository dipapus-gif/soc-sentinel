import Link from "next/link";
import { db } from "@/db";
import { customers, scans } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import ScanForm from "@/components/dashboard/ScanForm";
import { StatusBadge } from "@/components/ui/Badge";
import { relativeTime } from "@/lib/format";
import { riskClass, vtToneClass, vtVerdict } from "@/lib/customers";

export const dynamic = "force-dynamic";

export default async function ScannerPage() {
  const user = await requireUser();
  const allScans = await db
    .select({ scan: scans, customerName: customers.name })
    .from(scans)
    .leftJoin(customers, eq(scans.customerId, customers.id))
    .where(eq(scans.userId, user.id))
    .orderBy(desc(scans.createdAt))
    .limit(30);
  const customerOptions = await db
    .select({ id: customers.id, name: customers.name, domain: customers.domain })
    .from(customers)
    .where(eq(customers.userId, user.id))
    .orderBy(customers.name);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Vulnerability Scanner</h1>
        <p className="mt-1 text-sm text-slate-400">
          Safe nmap-style TCP port scanning, HTTP security header, TLS and DNS posture checks, plus VirusTotal multi-engine analysis of URLs, domains, IPs and file hashes.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <ScanForm customers={customerOptions} />
        </div>
        <div className="lg:col-span-2">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">Scan History</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2 pr-4">Target</th>
                    <th className="pb-2 pr-4">Customer</th>
                    <th className="pb-2 pr-4">Type</th>
                    <th className="pb-2 pr-4">Risk</th>
                    <th className="pb-2 pr-4">VirusTotal</th>
                    <th className="pb-2 pr-4">Status</th>
                    <th className="pb-2 pr-4">When</th>
                  </tr>
                </thead>
                <tbody>
                  {allScans.map(({ scan: s, customerName }) => {
                    const vt = vtVerdict(s.results);
                    return (
                      <tr key={s.id} className="border-b border-white/5 last:border-0">
                        <td className="py-2.5 pr-4">
                          <Link href={`/dashboard/scanner/${s.id}`} className="font-medium text-slate-200 hover:text-emerald-400">
                            {s.target}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-4 text-slate-400">
                          {s.customerId && customerName ? (
                            <Link href={`/dashboard/customers/${s.customerId}`} className="hover:text-emerald-400">
                              {customerName}
                            </Link>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 capitalize text-slate-400">{s.scanType}</td>
                        <td className={`py-2.5 pr-4 ${riskClass(s.riskScore)}`}>{s.riskScore}/100</td>
                        <td className={`py-2.5 pr-4 ${vtToneClass[vt.tone]}`}>{vt.label}</td>
                        <td className="py-2.5 pr-4"><StatusBadge status={s.status} /></td>
                        <td className="py-2.5 pr-4 text-slate-500">{relativeTime(s.createdAt)}</td>
                      </tr>
                    );
                  })}
                  {allScans.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No scans yet — run your first scan to see results here.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
