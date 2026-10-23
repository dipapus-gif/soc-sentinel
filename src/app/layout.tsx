import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "SOC Sentinel — AI-Powered Security Operations Platform",
  description:
    "SOC Sentinel is an all-in-one security operations platform: vulnerability scanning, threat detection, MITRE ATT&CK mapping, incident response, SIEM integration (Splunk/Wazuh), and an AI co-pilot for pentesting & bug bounty teams.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#060a14] text-slate-100 antialiased">{children}</body>
    </html>
  );
}
