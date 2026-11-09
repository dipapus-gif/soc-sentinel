import type { ReactNode } from "react";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import Sidebar from "@/components/dashboard/Sidebar";
import MobileNav from "@/components/dashboard/MobileNav";
import CopilotWidget from "@/components/dashboard/CopilotWidget";
import UserMenu from "@/components/dashboard/UserMenu";
import { requireUser } from "@/lib/auth";
import { KeyRound } from "lucide-react";
import NotificationBell from "@/components/dashboard/NotificationBell";
import ThemeToggle from "@/components/ThemeToggle";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const [account] = await db.select({ recoveryHash: users.recoveryHash }).from(users).where(eq(users.id, user.id));
  const needsRecoveryCode = Boolean(account) && !account.recoveryHash;
  return (
    <div className="flex min-h-screen bg-[#060a14]/90 text-slate-200">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-white/10 bg-[#0a0f1c]/80 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <MobileNav />
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 sm:flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Local mode: data stays on this computer
            </span>
            <ThemeToggle />
            <NotificationBell />
            <UserMenu name={user.name} email={user.email} />
          </div>
        </header>
        {needsRecoveryCode && (
          <Link
            href="/dashboard/account"
            className="flex items-center gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-200 hover:bg-amber-500/15 sm:px-6"
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            <span>
              <strong>Create a recovery code.</strong> Without one, a forgotten password cannot be reset. Click here to set it up.
            </span>
          </Link>
        )}
        <main className="flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
      <CopilotWidget />
    </div>
  );
}
