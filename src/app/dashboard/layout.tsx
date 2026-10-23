import type { ReactNode } from "react";
import Link from "next/link";
import Sidebar from "@/components/dashboard/Sidebar";
import MobileNav from "@/components/dashboard/MobileNav";
import CopilotWidget from "@/components/dashboard/CopilotWidget";
import { Bell, CircleUserRound } from "lucide-react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#060a14] text-slate-200">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-white/10 bg-[#0a0f1c]/80 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <MobileNav />
            <Link href="/" className="text-xs font-semibold text-slate-500 hover:text-slate-300">
              ← Back to site
            </Link>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 sm:flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Live demo environment
            </span>
            <Bell className="h-4.5 w-4.5 text-slate-400" />
            <div className="flex items-center gap-2">
              <CircleUserRound className="h-6 w-6 text-slate-400" />
              <span className="hidden text-sm text-slate-300 sm:inline">SOC Analyst</span>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
      <CopilotWidget />
    </div>
  );
}
