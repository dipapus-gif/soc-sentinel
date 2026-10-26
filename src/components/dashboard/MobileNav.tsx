"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import {
  LayoutDashboard,
  Radar,
  ShieldAlert,
  Network,
  FileWarning,
  Server,
  Swords,
  Satellite,
  Bot,
  Users,
  Menu,
  X,
} from "lucide-react";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/customers", label: "Customers", icon: Users },
  { href: "/dashboard/scanner", label: "Vulnerability Scanner", icon: Radar },
  { href: "/dashboard/threat-intel", label: "Threat Intelligence", icon: ShieldAlert },
  { href: "/dashboard/mitre", label: "MITRE ATT&CK", icon: Network },
  { href: "/dashboard/incidents", label: "Incident Reports", icon: FileWarning },
  { href: "/dashboard/siem", label: "SIEM Integrations", icon: Server },
  { href: "/dashboard/pentest", label: "Pentest & Bug Bounty", icon: Swords },
  { href: "/dashboard/satellite", label: "Global Scan Map", icon: Satellite },
  { href: "/dashboard/copilot", label: "AI Co-Pilot", icon: Bot },
];

export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  return (
    <div className="lg:hidden">
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-200"
      >
        <Menu className="h-4 w-4" /> Menu
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div className="w-72 flex-col overflow-y-auto border-r border-white/10 bg-[#0a0f1c] p-4">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="SOC Sentinel" className="h-8 w-8 rounded-lg" />
                <span className="text-sm font-bold text-white">SOC SENTINEL</span>
              </div>
              <button onClick={() => setOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-1">
              {NAV.map((item) => {
                const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={clsx(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                      active ? "bg-emerald-500/10 text-emerald-300" : "text-slate-400 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex-1 bg-black/60" onClick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
