import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: "SOC Sentinel — AI-Powered Security Operations Platform",
  description:
    "SOC Sentinel is an all-in-one security operations platform: vulnerability scanning, threat detection, MITRE ATT&CK mapping, incident response, SIEM integration (Splunk/Wazuh), and an AI co-pilot for pentesting & bug bounty teams.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-[#060a14] text-slate-100 antialiased">{children}</body>
    </html>
  );
}
