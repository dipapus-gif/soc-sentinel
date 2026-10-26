"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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

export default function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#0a0f1c] lg:flex">
      <div className="flex items-center gap-2 border-b border-white/10 px-5 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="SOC Sentinel" className="h-9 w-9 rounded-lg" />
        <div>
          <p className="text-sm font-bold tracking-wide text-white">SOC SENTINEL</p>
          <p className="text-[11px] text-slate-500">AI Security Operations</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV.map((item) => {
          const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-emerald-500/10 text-emerald-300 ring-1 ring-inset ring-emerald-500/30"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 px-4 py-4 text-[11px] leading-relaxed text-slate-500">
        <p className="font-semibold text-slate-400">Authorized Use Only</p>
        <p>Scan and test only assets you own or are explicitly authorized to assess.</p>
      </div>
    </aside>
  );
}
