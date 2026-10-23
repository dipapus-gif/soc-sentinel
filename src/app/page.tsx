import Link from "next/link";
import {
  Radar,
  ShieldAlert,
  Network,
  FileWarning,
  Server,
  Swords,
  Satellite,
  Bot,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Lock,
} from "lucide-react";

const FEATURES = [
  {
    icon: Radar,
    title: "Vulnerability & Port Scanning",
    description:
      "Nmap-style TCP connect scanning across 20+ common ports, plus HTTP header, TLS/SSL, and DNS (SPF/DMARC) posture checks for any authorized domain or IP.",
  },
  {
    icon: ShieldAlert,
    title: "Threat & Malware Detection",
    description:
      "Indicator tracker for IOCs (IPs, domains, hashes) with severity scoring, confidence ratings, and MITRE ATT&CK technique correlation. Ships with a sample-data generator so you can try it before connecting your own feeds.",
  },
  {
    icon: Network,
    title: "MITRE ATT&CK Mapping",
    description:
      "Full enterprise tactic/technique matrix. Tag incidents and alerts with ATT&CK IDs and get built-in detection & mitigation guidance for each technique.",
  },
  {
    icon: FileWarning,
    title: "Incident Response & Reporting",
    description:
      "Create, triage, and track incident reports end-to-end with severity, timeline notes, MITRE tagging, and print-ready report export.",
  },
  {
    icon: Server,
    title: "SIEM Integrations",
    description:
      "Connect Splunk, Wazuh, Elastic, or Sentinel. Test connectivity, sync alerts, and escalate SIEM detections straight into an incident with one click.",
  },
  {
    icon: Swords,
    title: "Pentest & Bug Bounty Workspace",
    description:
      "OWASP-aligned testing playbooks for SQL injection, XSS, SSRF, IDOR, and broken auth — plus a report template built for responsible disclosure.",
  },
  {
    icon: Satellite,
    title: "Global Scan Radar",
    description:
      "A live satellite-style radar view visualizing scan activity and inbound threat origins across your monitored attack surface.",
  },
  {
    icon: Bot,
    title: "AI SOC Co-Pilot",
    description:
      "An embedded AI analyst that explains alerts, maps behavior to ATT&CK, drafts incident reports, and writes SIEM detection queries on demand.",
  },
];

const STEPS = [
  {
    title: "Connect your attack surface",
    description: "Add domains, IPs, and SIEM sources (Splunk/Wazuh) you own or are authorized to monitor.",
  },
  {
    title: "Scan & detect",
    description: "Run safe, non-destructive vulnerability scans and ingest live alerts from your SIEM stack.",
  },
  {
    title: "Triage with AI + MITRE ATT&CK",
    description: "Sentinel AI maps findings to ATT&CK techniques and recommends remediation and detection logic.",
  },
  {
    title: "Respond & report",
    description: "Open an incident, collaborate on the timeline, and export a clean report for stakeholders.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#060a14] text-slate-100">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060a14]/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-7 w-7 text-emerald-400" />
            <span className="text-lg font-bold tracking-wide">SOC SENTINEL</span>
          </div>
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#mitre" className="hover:text-white">MITRE ATT&CK</a>
            <a href="#workflow" className="hover:text-white">Workflow</a>
            <a href="#trust" className="hover:text-white">Responsible Use</a>
          </nav>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Launch Dashboard <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.18),transparent_60%)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#060a14]/40 via-[#060a14]/80 to-[#060a14]" />
        </div>
        <div className="relative mx-auto max-w-7xl px-6 py-28 text-center sm:py-36">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            Built for SOC analysts, pentesters & bug bounty hunters
          </span>
          <h1 className="mx-auto mt-6 max-w-4xl text-[clamp(2.2rem,6vw,4rem)] font-bold leading-[1.05] tracking-tight text-white">
            One platform for vulnerability scanning, threat detection &amp; incident response
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-300">
            SOC Sentinel combines nmap-style scanning, MITRE ATT&CK mapping, SIEM integrations for
            Splunk &amp; Wazuh, and an AI co-pilot into a single command center — so you can detect,
            investigate, and respond faster.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/dashboard"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-base font-semibold text-slate-950 transition hover:bg-emerald-400 sm:w-auto"
            >
              Launch the Dashboard <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/dashboard/scanner"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-6 py-3 text-base font-semibold text-white transition hover:bg-white/5 sm:w-auto"
            >
              Run a Vulnerability Scan
            </Link>
          </div>

          <div className="mx-auto mt-16 grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-4">
            {[
              ["14", "ATT&CK Tactics"],
              ["60+", "Techniques Mapped"],
              ["20+", "Ports Checked / Scan"],
              ["24/7", "AI Co-Pilot"],
            ].map(([stat, label]) => (
              <div key={label}>
                <p className="text-3xl font-bold text-emerald-400">{stat}</p>
                <p className="mt-1 text-xs uppercase tracking-wide text-slate-400">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">Everything a modern SOC needs</h2>
          <p className="mt-4 text-slate-400">
            From external attack surface scanning to AI-assisted incident response — purpose-built for
            security operations, red team, and bug bounty workflows.
          </p>
        </div>
        <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition hover:border-emerald-500/30 hover:bg-white/[0.05]"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                <f.icon className="h-5.5 w-5.5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-white">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* MITRE strip */}
      <section id="mitre" className="border-y border-white/10 bg-white/[0.02] py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 lg:grid-cols-2">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">MITRE ATT&CK®</span>
            <h2 className="mt-3 text-3xl font-bold text-white">Speak the same language as every red team</h2>
            <p className="mt-4 text-slate-400">
              Every alert, scan finding, and incident can be tagged with real MITRE ATT&CK technique IDs —
              from Reconnaissance (T1595) through Impact (T1486) — with built-in detection and mitigation
              guidance so analysts know exactly what to do next.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-300">
              {[
                "14 enterprise tactics, 60+ techniques bundled in-app",
                "One-click tagging of incidents with ATT&CK IDs",
                "AI co-pilot explains any technique in plain language",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              href="/dashboard/mitre"
              className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
            >
              Explore the ATT&CK matrix <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {Array.from({ length: 28 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square rounded-md border border-white/10 bg-gradient-to-br from-emerald-500/20 to-transparent"
                style={{ opacity: 0.3 + ((i * 7) % 10) / 14 }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section id="workflow" className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">How SOC Sentinel fits your workflow</h2>
        </div>
        <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <div key={step.title} className="relative rounded-2xl border border-white/10 p-6">
              <span className="text-5xl font-black text-white/10">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 text-base font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-sm text-slate-400">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Responsible use / trust */}
      <section id="trust" className="border-y border-white/10 bg-white/[0.02] py-20">
        <div className="mx-auto max-w-4xl px-6 text-center">
          <Lock className="mx-auto h-9 w-9 text-emerald-400" />
          <h2 className="mt-4 text-2xl font-bold text-white sm:text-3xl">Built for authorized, responsible security testing</h2>
          <p className="mx-auto mt-4 max-w-2xl text-slate-400">
            SOC Sentinel&apos;s scanning and pentest tooling perform safe, non-destructive checks (port
            reachability, HTTP security headers, TLS, DNS hygiene) and provide OWASP-aligned testing
            methodology for your own assets or engagements where you hold explicit written authorization.
            We never auto-launch exploits or attacks against third parties.
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-5xl px-6 py-24 text-center">
        <h2 className="text-3xl font-bold text-white sm:text-4xl">Ready to run your first scan?</h2>
        <p className="mt-4 text-slate-400">No install required — launch the dashboard and start in seconds.</p>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-7 py-3.5 text-base font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          Launch the Dashboard <ArrowRight className="h-5 w-5" />
        </Link>
      </section>

      <footer className="border-t border-white/10 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-sm text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <span>SOC Sentinel</span>
          </div>
          <p>© {new Date().getFullYear()} SOC Sentinel. For authorized security operations use only.</p>
        </div>
      </footer>
    </main>
  );
}
