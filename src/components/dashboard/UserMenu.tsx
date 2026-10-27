"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleUserRound, LogOut } from "lucide-react";

export default function UserMenu({ name, email }: { name: string; email: string }) {
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.assign("/login");
  }

  return (
    <div className="flex items-center gap-3">
      <Link href="/dashboard/account" className="flex items-center gap-2 hover:text-white" title={`${email} - account settings`}>
        <CircleUserRound className="h-6 w-6 text-slate-400" />
        <span className="hidden max-w-[10rem] truncate text-sm text-slate-300 sm:inline">{name}</span>
      </Link>
      <button
        type="button"
        onClick={signOut}
        disabled={busy}
        className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-white disabled:opacity-60"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Sign out</span>
      </button>
    </div>
  );
}
