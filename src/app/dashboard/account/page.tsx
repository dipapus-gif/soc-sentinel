import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import AccountPanel from "@/components/dashboard/AccountPanel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account — SOC Sentinel" };

export default async function AccountPage() {
  const session = await requireUser();
  const [user] = await db.select({ recoveryHash: users.recoveryHash }).from(users).where(eq(users.id, session.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Account</h1>
        <p className="mt-1 text-sm text-slate-400">
          Signed in as {session.name} ({session.email}). Your account only protects the data on this computer.
        </p>
      </div>
      <AccountPanel email={session.email} hasRecovery={Boolean(user?.recoveryHash)} />
    </div>
  );
}
