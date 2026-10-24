import Link from "next/link";
import { db } from "@/db";
import { incidents } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { SeverityBadge, StatusBadge } from "@/components/ui/Badge";
import { relativeTime } from "@/lib/format";
import { Plus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function IncidentsPage() {
  const user = await requireUser();
  const rows = await db
    .select()
    .from(incidents)
    .where(eq(incidents.userId, user.id))
    .orderBy(desc(incidents.createdAt));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Incident Reports</h1>
          <p className="mt-1 text-sm text-slate-400">{rows.length} total incidents tracked.</p>
        </div>
        <Link
          href="/dashboard/incidents/new"
          className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" /> New Incident
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/[0.03]">
            <tr className="text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Assigned</th>
              <th className="px-4 py-3">Updated</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id} className="border-t border-white/5 hover:bg-white/[0.02]">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/incidents/${i.id}`} className="font-medium text-slate-200 hover:text-emerald-400">
                    {i.title}
                  </Link>
                </td>
                <td className="px-4 py-3 capitalize text-slate-400">{i.category.replace("-", " ")}</td>
                <td className="px-4 py-3"><SeverityBadge severity={i.severity} /></td>
                <td className="px-4 py-3"><StatusBadge status={i.status} /></td>
                <td className="px-4 py-3 text-slate-400">{i.assignedTo}</td>
                <td className="px-4 py-3 text-slate-500">{relativeTime(i.updatedAt)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No incidents yet. Create one or escalate a scan/alert finding.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
