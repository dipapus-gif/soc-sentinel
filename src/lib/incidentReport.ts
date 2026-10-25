import type { DnsInfo, PortResult, WebCheckResult } from "./scanner";
import { vtEngineCount, type VtReport } from "./virustotal";

// Builds a full incident report from a finished scan: executive summary, scope, evidence-based findings with
// impact and remediation, threat intelligence, MITRE ATT&CK mapping and next steps. The output is plain text
// with "## " headings and "- " bullets, which the incident page renders as a structured document.

type ScanLike = {
  id: number;
  target: string;
  scanType: string;
  riskScore: number;
  authorizedBy: string;
  createdAt: Date | string;
  results: unknown;
};

type Level = "low" | "medium" | "high" | "critical";

type Finding = {
  severity: Level;
  title: string;
  evidence: string;
  impact: string;
  fix: string;
};

const RISKY_PORTS: Record<number, { impact: string; fix: string }> = {
  21: { impact: "FTP sends credentials and data unencrypted and is a frequent brute-force target.", fix: "Disable FTP or replace it with SFTP/FTPS; restrict to known IPs." },
  23: { impact: "Telnet is unencrypted and gives remote shell access to anyone who guesses credentials.", fix: "Disable Telnet and use SSH with key-based authentication." },
  445: { impact: "SMB exposed to the internet is a common ransomware and worm entry point.", fix: "Block 445 at the perimeter firewall; allow only over VPN." },
  1433: { impact: "A database port reachable from the internet invites credential attacks and exploitation.", fix: "Bind the database to private interfaces only and require VPN or an allow-list." },
  3306: { impact: "A database port reachable from the internet invites credential attacks and exploitation.", fix: "Bind MySQL to private interfaces only and require VPN or an allow-list." },
  3389: { impact: "Exposed RDP is one of the most common initial-access routes for ransomware operators.", fix: "Remove public exposure; require VPN or an RD Gateway with MFA and account lockout." },
  5432: { impact: "A database port reachable from the internet invites credential attacks and exploitation.", fix: "Bind PostgreSQL to private interfaces only and require VPN or an allow-list." },
  5900: { impact: "VNC frequently has weak or no authentication and exposes the whole desktop.", fix: "Remove public exposure; tunnel through VPN/SSH." },
  6379: { impact: "Redis is often unauthenticated by default and allows data theft or remote code execution.", fix: "Bind to localhost/private network and set a strong password (requirepass/ACLs)." },
  9200: { impact: "An open Elasticsearch API can leak or destroy all indexed data.", fix: "Restrict to private networks and enable authentication and TLS." },
  27017: { impact: "An open MongoDB instance can leak or destroy all stored data.", fix: "Bind to private interfaces and enable authentication and TLS." },
};

const HEADER_IMPACT: Record<string, string> = {
  "strict-transport-security": "Browsers may be downgraded to plain HTTP (SSL-stripping), exposing sessions and credentials.",
  "content-security-policy": "Without a CSP, any injected script runs freely, making XSS and data injection far easier to exploit.",
  "x-content-type-options": "Browsers may MIME-sniff responses and execute content as a different type.",
  "x-frame-options": "The site can be embedded in a hostile page, enabling clickjacking.",
  "referrer-policy": "Full URLs (which may include tokens or identifiers) can leak to third-party sites.",
  "permissions-policy": "Powerful browser features (camera, location, etc.) are not restricted for embedded content.",
};

const HEADER_FIX: Record<string, string> = {
  "strict-transport-security": "Send `Strict-Transport-Security: max-age=31536000; includeSubDomains` over HTTPS.",
  "content-security-policy": "Define a CSP (start in report-only mode) that allows only the sources the site needs.",
  "x-content-type-options": "Send `X-Content-Type-Options: nosniff`.",
  "x-frame-options": "Send `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`).",
  "referrer-policy": "Send `Referrer-Policy: strict-origin-when-cross-origin`.",
  "permissions-policy": "Send a `Permissions-Policy` that disables features the site does not use.",
};

function levelFromScore(score: number): Level {
  return score >= 70 ? "critical" : score >= 40 ? "high" : score >= 15 ? "medium" : "low";
}

const RANK: Record<Level, number> = { critical: 0, high: 1, medium: 2, low: 3 };

function when(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return `${date.toUTCString()}`;
}

export function buildIncidentFromScan(scan: ScanLike): {
  title: string;
  description: string;
  severity: Level;
  category: string;
  affectedAssets: string;
  mitreTechniques: string[];
} {
  const r = (scan.results ?? {}) as {
    ports?: PortResult[];
    web?: WebCheckResult | null;
    dnsInfo?: DnsInfo | null;
    vt?: VtReport | null;
    hostname?: string;
  };
  const ports = r.ports ?? [];
  const web = r.web ?? null;
  const dnsInfo = r.dnsInfo ?? null;
  const vt = r.vt ?? null;

  const findings: Finding[] = [];
  const mitre = new Set<string>();
  const openPorts = ports.filter((p) => p.state === "open");

  // --- VirusTotal ---------------------------------------------------------
  if (vt?.status === "completed" && vt.stats) {
    const { malicious, suspicious } = vt.stats;
    if (malicious > 0 || suspicious > 0) {
      const flagged = vt.vendors?.filter((v) => v.category === "malicious" || v.category === "suspicious") ?? [];
      findings.push({
        severity: malicious >= 3 ? "critical" : malicious > 0 ? "high" : "medium",
        title: `Flagged by VirusTotal (${malicious} malicious, ${suspicious} suspicious of ${vtEngineCount(vt.stats)} engines)`,
        evidence: flagged.length
          ? `Detections: ${flagged.slice(0, 8).map((v) => `${v.engine}${v.result ? ` (${v.result})` : ""}`).join(", ")}${flagged.length > 8 ? `, +${flagged.length - 8} more` : ""}.`
          : "One or more engines reported this indicator as harmful.",
        impact: "Security vendors consider this indicator associated with malware, phishing or other abuse. Visitors may be blocked by browsers and email filters, and the asset may be compromised.",
        fix: "Review the VirusTotal report, check the site for injected content or unauthorised files, remove it, rotate credentials, then request a review from each flagging vendor.",
      });
      mitre.add("T1566"); // phishing
      mitre.add("T1190");
    }
  }

  // --- Exposed files ------------------------------------------------------
  const exposed = web?.exposedPaths.filter((p) => p.risk === "high") ?? [];
  if (exposed.length) {
    findings.push({
      severity: "critical",
      title: `Sensitive files publicly retrievable (${exposed.length})`,
      evidence: `Content matching the expected file format was returned for: ${exposed.map((p) => p.path).join(", ")}.`,
      impact: "Configuration, credential or source-code files can hand attackers secrets, database access or a map of the application.",
      fix: "Remove these files from the web root, block dotfiles and backups in the web server config, and rotate every secret that was inside them.",
    });
    mitre.add("T1552");
    mitre.add("T1190");
  }

  // --- Ports --------------------------------------------------------------
  for (const p of openPorts) {
    const info = RISKY_PORTS[p.port];
    if (!info) continue;
    findings.push({
      severity: "high",
      title: `${p.service} (TCP ${p.port}) exposed to the internet`,
      evidence: `TCP connect to port ${p.port} succeeded from the scanner.`,
      impact: info.impact,
      fix: info.fix,
    });
    mitre.add("T1046");
    mitre.add("T1133");
  }

  // --- TLS ----------------------------------------------------------------
  if (web?.tls) {
    if (!web.tls.valid) {
      findings.push({
        severity: "high",
        title: "TLS certificate problem",
        evidence: web.tls.error ?? "The certificate could not be validated.",
        impact: "Users see browser warnings and traffic may be open to interception.",
        fix: "Install a valid certificate from a trusted CA that matches the hostname.",
      });
    } else if (web.tls.daysRemaining !== undefined && web.tls.daysRemaining < 14) {
      findings.push({
        severity: "medium",
        title: `TLS certificate expires in ${web.tls.daysRemaining} day(s)`,
        evidence: `Valid until ${web.tls.validTo} (issuer: ${web.tls.issuer ?? "unknown"}).`,
        impact: "When it expires, browsers will block the site.",
        fix: "Renew now and enable automatic renewal.",
      });
    }
  }

  // --- Headers ------------------------------------------------------------
  const missing = (web?.headers ?? []).filter((h) => !h.present);
  for (const h of missing) {
    findings.push({
      severity: h.severity === "high" ? "high" : h.severity === "medium" ? "medium" : "low",
      title: `Missing security header: ${h.header}`,
      evidence: "The header was absent from the HTTP response.",
      impact: HEADER_IMPACT[h.header] ?? h.advice,
      fix: HEADER_FIX[h.header] ?? h.advice,
    });
  }
  if (missing.length) mitre.add("T1190");

  // --- Cookies ------------------------------------------------------------
  const badCookies = (web?.cookies ?? []).filter((c) => !c.secure || !c.httpOnly);
  if (badCookies.length) {
    findings.push({
      severity: "medium",
      title: `${badCookies.length} cookie(s) missing Secure/HttpOnly`,
      evidence: badCookies.map((c) => `${c.name} (${[!c.secure && "no Secure", !c.httpOnly && "no HttpOnly"].filter(Boolean).join(", ")})`).join("; "),
      impact: "Cookies can be read by injected scripts or sent over unencrypted connections, enabling session theft.",
      fix: "Set the Secure, HttpOnly and SameSite attributes on all session cookies.",
    });
  }

  // --- DNS / email --------------------------------------------------------
  if (dnsInfo && !dnsInfo.hasSpf) {
    findings.push({
      severity: "medium",
      title: "No SPF record",
      evidence: "No TXT record containing v=spf1 was found.",
      impact: "Anyone can send email that appears to come from this domain, which helps phishing.",
      fix: "Publish an SPF record listing your legitimate senders, ending in `-all` or `~all`.",
    });
    mitre.add("T1566");
  }
  if (dnsInfo && !dnsInfo.hasDmarc) {
    findings.push({
      severity: "medium",
      title: "No DMARC policy",
      evidence: `No TXT record found at _dmarc.${r.hostname ?? scan.target}.`,
      impact: "Receivers are not told how to treat spoofed mail, and you get no abuse reports.",
      fix: "Publish `v=DMARC1; p=none; rua=mailto:you@domain` first, then move to quarantine/reject.",
    });
    mitre.add("T1566");
  }

  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity]);

  // Reconnaissance is always relevant: the scan itself is active scanning (authorised).
  if (ports.length) mitre.add("T1595");

  const scoreLevel = levelFromScore(scan.riskScore);
  const topFinding: Level = findings.length ? findings[0].severity : "low";
  const severity: Level = RANK[topFinding] < RANK[scoreLevel] ? topFinding : scoreLevel;
  const count = (l: Level) => findings.filter((f) => f.severity === l).length;

  const lines: string[] = [];
  const push = (...l: string[]) => lines.push(...l);

  push("## Executive Summary");
  push(
    `An automated security assessment of ${scan.target} on ${when(scan.createdAt)} produced a risk score of ${scan.riskScore}/100 (${levelFromScore(scan.riskScore).toUpperCase()}). ` +
      (findings.length
        ? `${findings.length} finding(s) were recorded: ${count("critical")} critical, ${count("high")} high, ${count("medium")} medium, ${count("low")} low.`
        : "No significant issues were detected by the automated checks.")
  );
  if (vt?.status === "completed" && vt.stats) {
    push(
      `VirusTotal reputation: ${vt.stats.malicious} malicious and ${vt.stats.suspicious} suspicious detections out of ${vtEngineCount(vt.stats)} security engines.`
    );
  }
  push("");

  push("## Scope and Method");
  push(`- Target: ${scan.target}`);
  push(`- Scan ID: #${scan.id} (${scan.scanType})`);
  push(`- Authorised by: ${scan.authorizedBy}`);
  push("- Checks: TCP connect probes on common service ports, HTTP security-header review, TLS certificate inspection, sensitive-file exposure checks with content validation, DNS/SPF/DMARC review" + (vt ? ", and a multi-engine VirusTotal lookup." : "."));
  push("- All checks are passive and non-destructive; no exploitation or credential guessing was attempted.");
  push("");

  push("## Risk Assessment");
  push(`- Overall risk score: ${scan.riskScore}/100 — ${levelFromScore(scan.riskScore)}`);
  push(`- Open ports found: ${openPorts.length} of ${ports.length} checked${openPorts.length ? ` (${openPorts.map((p) => `${p.port}/${p.service}`).join(", ")})` : ""}`);
  if (web && !web.error) push(`- Security headers present: ${web.headers.filter((h) => h.present).length} of ${web.headers.length}`);
  if (web?.server) push(`- Server banner: ${web.server}${web.poweredBy ? ` / ${web.poweredBy}` : ""}`);
  push("");

  push("## Detailed Findings");
  if (!findings.length) push("No findings.");
  findings.forEach((f, i) => {
    push(`### ${i + 1}. [${f.severity.toUpperCase()}] ${f.title}`);
    push(`- Evidence: ${f.evidence}`);
    push(`- Impact: ${f.impact}`);
    push(`- Remediation: ${f.fix}`);
  });
  push("");

  if (vt) {
    push("## Threat Intelligence (VirusTotal)");
    if (vt.status === "completed" && vt.stats) {
      push(`- Indicator: ${vt.indicator} (${vt.kind})`);
      push(`- Detections: ${vt.stats.malicious} malicious, ${vt.stats.suspicious} suspicious, ${vt.stats.harmless} clean, ${vt.stats.undetected} unrated`);
      if (vt.categories?.length) push(`- Categories: ${vt.categories.join(", ")}`);
      if (typeof vt.reputation === "number") push(`- Community reputation: ${vt.reputation}`);
      if (vt.lastAnalysis) push(`- Last analysed: ${new Date(vt.lastAnalysis).toUTCString()}`);
      push(`- Full report: ${vt.permalink}`);
    } else if (vt.status === "queued") {
      push("- VirusTotal analysis was still running when this report was created; re-open the scan and press Refresh.");
    } else {
      push(`- VirusTotal lookup unavailable: ${vt.error ?? "unknown error"}`);
    }
    push("");
  }

  push("## Recommended Actions");
  const urgent = findings.filter((f) => f.severity === "critical" || f.severity === "high");
  const soon = findings.filter((f) => f.severity === "medium");
  const later = findings.filter((f) => f.severity === "low");
  push("Immediate (within 24 hours):");
  if (urgent.length) urgent.forEach((f) => push(`- ${f.fix}  (${f.title})`));
  else push("- None required.");
  push("Short term (this week):");
  if (soon.length) soon.forEach((f) => push(`- ${f.fix}  (${f.title})`));
  else push("- None required.");
  push("Hardening (this month):");
  if (later.length) later.forEach((f) => push(`- ${f.fix}  (${f.title})`));
  else push("- Re-scan after changes to confirm the findings are closed.");
  push("");

  push("## Containment and Next Steps");
  push("- Assign an owner for each critical and high finding and record progress in the investigation timeline below.");
  if (exposed.length || (vt?.stats?.malicious ?? 0) > 0) {
    push("- Treat the asset as potentially compromised: preserve logs, review recent file changes, and rotate any credentials stored on it.");
  }
  push("- Re-run the scan after remediation and attach the new report as closing evidence.");
  push("");

  if (mitre.size) {
    push("## MITRE ATT&CK Mapping");
    push(`- Related techniques: ${Array.from(mitre).join(", ")} (see the technique list on this incident).`);
    push("");
  }

  const notes: string[] = [];
  if (web?.botChallenge) {
    notes.push("The site answers automated clients with a JavaScript bot check (typical of free hosts such as InfinityFree), so header and sensitive-file results describe the challenge response, not necessarily the real pages.");
  }
  if (web?.softNotFound) {
    notes.push("The site returns HTTP 200 for pages that do not exist, so file exposure was judged by content signature rather than status code.");
  }
  notes.push("Automated checks cannot prove a system is secure; a clean result does not replace manual testing.");
  push("## Limitations");
  notes.forEach((n) => push(`- ${n}`));

  return {
    title: `Security assessment findings: ${scan.target}`,
    description: lines.join("\n").slice(0, 19000),
    severity,
    category: "vulnerability",
    affectedAssets: scan.target,
    mitreTechniques: Array.from(mitre),
  };
}
