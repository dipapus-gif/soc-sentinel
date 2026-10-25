import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { customers, scans } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { parseId, riskClass, vtToneClass, vtVerdict } from "@/lib/customers";
import CustomerForm from "@/components/dashboard/CustomerForm";
import DeleteCustomerButton from "@/components/dashboard/DeleteCustomerButton";
import ScanForm from "@/components/dashboard/ScanForm";
import { StatusBadge } from "@/components/ui/Badge";
import { formatDate, relativeTime } from "@/lib/format";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = parseId((await params).id);
  if (!id) notFound();

  const [customer] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.id, id), eq(customers.userId, user.id)));
  if (!customer) notFound();

  const customerScans = await db
    .select()
    .from(scans)
    .where(and(eq(scans.customerId, id), eq(scans.userId, user.id)))
    .orderBy(desc(scans.createdAt))
    .limit(100);

  const scanCount = customerScans.length;
  const maxRisk = customerScans.reduce((m, s) => Math.max(m, s.riskScore), 0);
  const vtFlaggedScans = customerScans.filter((s) => vtVerdict(s.results).tone === "bad").length;
  const latest = customerScans[0];

  return (
    <div className="space-y-6">
      <Link href="/dashboard/customers" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300">
        <ArrowLeft className="h-3.5 w-3.5" /> All customers
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">{customer.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400">
            <StatusBadge status={customer.status} />
            {customer.domain && <span>{customer.domain}</span>}
            {customer.industry && <span>{customer.industry}</span>}
            <span className="text-slate-500">Added {formatDate(customer.createdAt)}</span>
          </p>
          {(customer.contactName || customer.contactEmail) && (
            <p className="mt-1 text-sm text-slate-400">
              Contact: {customer.contactName}
              {customer.contactName && customer.contactEmail ? " · " : ""}
              {customer.contactEmail && (
                <a href={`mailto:${customer.contactEmail}`} className="text-emerald-400 hover:underline">
                  {customer.contactEmail}
                </a>
              )}
            </p>
          )}
          {customer.notes && <p className="mt-2 max-w-2xl whitespace-pre-line text-sm text-slate-500">{customer.notes}</p>}
        </div>
        <DeleteCustomerButton id={customer.id} name={customer.name} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Scans</p>
          <p className="mt-1 text-2xl font-bold text-white">{scanCount}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Highest risk</p>
          <p className={`mt-1 text-2xl font-bold ${scanCount ? riskClass(maxRisk) : "text-slate-600"}`}>
            {scanCount ? `${maxRisk}/100` : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Scans flagged by VirusTotal</p>
          <p className={`mt-1 text-2xl font-bold ${vtFlaggedScans > 0 ? "text-rose-400" : scanCount ? "text-emerald-400" : "text-slate-600"}`}>
            {scanCount ? vtFlaggedScans : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Last scan</p>
          <p className="mt-1 text-2xl font-bold text-white">{latest ? relativeTime(latest.createdAt) : "—"}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <ScanForm
            customers={[{ id: customer.id, name: customer.name, domain: customer.domain }]}
            defaultCustomerId={customer.id}
          />
          <details className="group">
            <summary className="cursor-pointer rounded-lg border border-white/10 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5">
              Edit customer details
            </summary>
            <div className="mt-3">
              <CustomerForm
                customer={{
                  id: customer.id,
                  name: customer.name,
                  domain: customer.domain,
                  contactName: customer.contactName,
                  contactEmail: customer.contactEmail,
                  industry: customer.industry,
                  status: customer.status,
                  notes: customer.notes,
                }}
              />
            </div>
          </details>
        </div>

        <div className="lg:col-span-2">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">Scan Results</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2 pr-4">Target</th>
                    <th className="pb-2 pr-4">Type</th>
                    <th className="pb-2 pr-4">Risk</th>
                    <th className="pb-2 pr-4">VirusTotal</th>
                    <th className="pb-2 pr-4">Status</th>
                    <th className="pb-2 pr-4">When</th>
                  </tr>
                </thead>
                <tbody>
                  {customerScans.map((s) => {
                    const vt = vtVerdict(s.results);
                    return (
                      <tr key={s.id} className="border-b border-white/5 last:border-0">
                        <td className="py-2.5 pr-4">
                          <Link href={`/dashboard/scanner/${s.id}`} className="font-medium text-slate-200 hover:text-emerald-400">
                            {s.target}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-4 capitalize text-slate-400">{s.scanType}</td>
                        <td className={`py-2.5 pr-4 ${riskClass(s.riskScore)}`}>{s.riskScore}/100</td>
                        <td className={`py-2.5 pr-4 ${vtToneClass[vt.tone]}`}>{vt.label}</td>
                        <td className="py-2.5 pr-4"><StatusBadge status={s.status} /></td>
                        <td className="py-2.5 pr-4 text-slate-500">{relativeTime(s.createdAt)}</td>
                      </tr>
                    );
                  })}
                  {customerScans.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No scans for this customer yet. Start one on the left; the result and VirusTotal verdict will appear here.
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
