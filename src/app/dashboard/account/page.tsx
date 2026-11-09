import { eq } from "drizzle-orm";
import { CheckCircle2, XCircle } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { isEmailConfigured } from "@/lib/email";
import AccountPanel from "@/components/dashboard/AccountPanel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account — SOC Sentinel" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string }>;
}) {
  const session = await requireUser();
  const { verified } = await searchParams;
  const [user] = await db
    .select({ recoveryHash: users.recoveryHash, emailVerified: users.emailVerified })
    .from(users)
    .where(eq(users.id, session.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Account</h1>
        <p className="mt-1 text-sm text-slate-400">
          Signed in as {session.name} ({session.email}). Your account only protects the data on this computer.
        </p>
      </div>

      {verified === "1" && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Your e-mail address is confirmed.
        </div>
      )}
      {verified === "0" && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          <XCircle className="h-4 w-4 shrink-0" />
          That confirmation link is invalid or has expired. Request a new one below.
        </div>
      )}

      <AccountPanel
        email={session.email}
        hasRecovery={Boolean(user?.recoveryHash)}
        emailVerified={Boolean(user?.emailVerified)}
        emailConfigured={isEmailConfigured()}
      />
    </div>
  );
}
