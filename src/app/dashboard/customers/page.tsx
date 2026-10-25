import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listCustomersWithStats, riskClass } from "@/lib/customers";
import CustomerForm from "@/components/dashboard/CustomerForm";
import { StatusBadge } from "@/components/ui/Badge";
import { relativeTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const user = await requireUser();
  const rows = await listCustomersWithStats(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Customers</h1>
        <p className="mt-1 text-sm text-slate-400">
          {rows.length} {rows.length === 1 ? "customer" : "customers"}. Open a customer to see every scan run for them,
          including the VirusTotal verdicts, or to start a new scan.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <CustomerForm />
        </div>
        <div className="lg:col-span-2">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">All Customers</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2 pr-4">Customer</th>
                    <th className="pb-2 pr-4">Status</th>
                    <th className="pb-2 pr-4">Scans</th>
                    <th className="pb-2 pr-4">Top risk</th>
                    <th className="pb-2 pr-4">VT flags</th>
                    <th className="pb-2 pr-4">Last scan</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className="border-b border-white/5 last:border-0">
                      <td className="py-2.5 pr-4">
                        <Link href={`/dashboard/customers/${c.id}`} className="font-medium text-slate-200 hover:text-emerald-400">
                          {c.name}
                        </Link>
                        {c.domain && <p className="text-xs text-slate-500">{c.domain}</p>}
                      </td>
                      <td className="py-2.5 pr-4"><StatusBadge status={c.status} /></td>
                      <td className="py-2.5 pr-4 text-slate-300">{c.scanCount}</td>
                      <td className="py-2.5 pr-4">
                        {c.scanCount > 0 ? (
                          <span className={riskClass(c.maxRisk)}>{c.maxRisk}/100</span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4">
                        {c.scanCount > 0 ? (
                          <span className={c.vtFlagged > 0 ? "text-rose-400" : "text-emerald-400"}>
                            {c.vtFlagged > 0 ? `${c.vtFlagged} engines` : "None"}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-500">{c.lastScanAt ? relativeTime(c.lastScanAt) : "—"}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No customers yet — add your first one to start organising scans by customer.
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
