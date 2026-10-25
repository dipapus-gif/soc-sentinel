import { connect } from "node:net";
import { connect as tlsConnect } from "node:tls";
import dns from "node:dns/promises";
import type { VtReport } from "./virustotal";

// ---------------------------------------------------------------------------
// Lightweight, safe "attack surface" scanning utilities.
// These perform passive/non-destructive checks only (TCP connect probes,
// HTTP header inspection, TLS certificate inspection, DNS lookups and
// presence checks for commonly-exposed sensitive paths). They never attempt
// to exploit, inject payloads, brute-force, or otherwise interact
// maliciously with a target. Intended for authorized self-assessment of
// infrastructure you own or are explicitly permitted to test.
// ---------------------------------------------------------------------------

export const COMMON_PORTS: { port: number; service: string }[] = [
  { port: 21, service: "FTP" },
  { port: 22, service: "SSH" },
  { port: 23, service: "Telnet" },
  { port: 25, service: "SMTP" },
  { port: 53, service: "DNS" },
  { port: 80, service: "HTTP" },
  { port: 110, service: "POP3" },
  { port: 143, service: "IMAP" },
  { port: 443, service: "HTTPS" },
  { port: 445, service: "SMB" },
  { port: 465, service: "SMTPS" },
  { port: 587, service: "SMTP (Submission)" },
  { port: 993, service: "IMAPS" },
  { port: 995, service: "POP3S" },
  { port: 1433, service: "MSSQL" },
  { port: 3306, service: "MySQL" },
  { port: 3389, service: "RDP" },
  { port: 5432, service: "PostgreSQL" },
  { port: 5900, service: "VNC" },
  { port: 6379, service: "Redis" },
  { port: 8080, service: "HTTP-Alt" },
  { port: 8443, service: "HTTPS-Alt" },
  { port: 9200, service: "Elasticsearch" },
  { port: 27017, service: "MongoDB" },
];

export type PortResult = { port: number; service: string; state: "open" | "closed" | "filtered" };

export function scanPort(host: string, port: number, timeoutMs = 1000): Promise<"open" | "closed" | "filtered"> {
  return new Promise((resolve) => {
    const socket = connect({ host, port, timeout: timeoutMs });
    let settled = false;
    const finish = (state: "open" | "closed" | "filtered") => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(state);
    };
    socket.once("connect", () => finish("open"));
    socket.once("timeout", () => finish("filtered"));
    socket.once("error", () => finish("closed"));
  });
}

export async function scanPorts(host: string, ports = COMMON_PORTS, concurrency = 8): Promise<PortResult[]> {
  const results: PortResult[] = [];
  let idx = 0;
  async function worker() {
    while (idx < ports.length) {
      const current = ports[idx++];
      const state = await scanPort(host, current.port);
      results.push({ ...current, state });
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, ports.length) }, worker));
  return results.sort((a, b) => a.port - b.port);
}

export type HeaderFinding = {
  header: string;
  present: boolean;
  value?: string;
  severity: "info" | "low" | "medium" | "high";
  advice: string;
};

const SECURITY_HEADERS: { header: string; advice: string; severityIfMissing: HeaderFinding["severity"] }[] = [
  {
    header: "strict-transport-security",
    advice: "Enforce HTTPS and prevent downgrade/SSL-stripping attacks.",
    severityIfMissing: "high",
  },
  {
    header: "content-security-policy",
    advice: "Mitigate XSS and data injection by restricting allowed content sources.",
    severityIfMissing: "high",
  },
  {
    header: "x-content-type-options",
    advice: "Prevent MIME-sniffing attacks (should be 'nosniff').",
    severityIfMissing: "medium",
  },
  {
    header: "x-frame-options",
    advice: "Prevent clickjacking by restricting framing (or use CSP frame-ancestors).",
    severityIfMissing: "medium",
  },
  {
    header: "referrer-policy",
    advice: "Limit referrer leakage to third parties.",
    severityIfMissing: "low",
  },
  {
    header: "permissions-policy",
    advice: "Restrict access to powerful browser features (camera, geolocation, etc).",
    severityIfMissing: "low",
  },
];

// Each path is only reported when the response body actually looks like that file. Many hosts (including
// free hosting platforms) answer HTTP 200 for every URL with a custom "not found" page or a bot-check page,
// so a bare 200 status is NOT evidence that a sensitive file is exposed.
const SENSITIVE_PATHS: { path: string; risk: "info" | "high"; signature: RegExp }[] = [
  { path: "/.env", risk: "high", signature: /^\s*[A-Z][A-Z0-9_]{2,}\s*=\s*\S*/m },
  { path: "/.git/config", risk: "high", signature: /\[core\]|\[remote "/ },
  { path: "/.git/HEAD", risk: "high", signature: /^ref:\s*refs\//m },
  { path: "/wp-config.php.bak", risk: "high", signature: /DB_NAME|DB_PASSWORD|table_prefix/ },
  { path: "/.aws/credentials", risk: "high", signature: /aws_access_key_id|aws_secret_access_key/i },
  { path: "/config.php.bak", risk: "high", signature: /<\?php|\$(db|conf|config)[a-z_]*\s*=|DB_(HOST|PASS)/i },
  { path: "/.DS_Store", risk: "high", signature: /Bud1/ },
  { path: "/backup.zip", risk: "high", signature: /^PK\x03\x04/ },
  { path: "/phpinfo.php", risk: "high", signature: /phpinfo\(\)|PHP Version/i },
  { path: "/server-status", risk: "high", signature: /Apache Server Status|Server Version:/i },
  { path: "/.well-known/security.txt", risk: "info", signature: /^\s*Contact:/im },
];

/** Read at most `max` bytes of a response body (as latin1 text) without downloading large files. */
async function readHead(res: Response, max = 4096): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (total < max) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(Buffer.from(value));
      total += value.byteLength;
    }
  } catch {
    /* partial body is fine */
  } finally {
    reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks).subarray(0, max).toString("latin1");
}

/** JavaScript "are you a browser?" interstitials (InfinityFree's aes.js / __test cookie, Cloudflare, etc.). */
function looksLikeBotChallenge(head: string): boolean {
  return (
    (/\/aes\.js/i.test(head) && /__test/i.test(head)) ||
    /Checking your browser before accessing|cf-browser-verification|Just a moment\.\.\.|_Incapsula_Resource/i.test(head)
  );
}

export type WebCheckResult = {
  finalUrl: string;
  statusCode: number | null;
  headers: HeaderFinding[];
  cookies: { name: string; secure: boolean; httpOnly: boolean; sameSite: string | null }[];
  exposedPaths: { path: string; status: number; risk: "info" | "high" }[];
  tls: TlsInfo | null;
  server?: string;
  poweredBy?: string;
  /** The site answered with a JavaScript bot check instead of its real page, so page-level checks were skipped. */
  botChallenge?: boolean;
  /** The site returns HTTP 200 for pages that do not exist (a "soft 404"). */
  softNotFound?: boolean;
  error?: string;
};

export type TlsInfo = {
  valid: boolean;
  issuer?: string;
  subject?: string;
  validFrom?: string;
  validTo?: string;
  daysRemaining?: number;
  protocol?: string | null;
  error?: string;
};

export function getTlsInfo(host: string, port = 443, timeoutMs = 4000): Promise<TlsInfo> {
  return new Promise((resolve) => {
    const socket = tlsConnect(
      { host, port, servername: host, timeout: timeoutMs, rejectUnauthorized: false },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          const protocol = socket.getProtocol();
          if (!cert || Object.keys(cert).length === 0) {
            resolve({ valid: false, error: "No certificate returned" });
          } else {
            const validTo = new Date(cert.valid_to);
            const daysRemaining = Math.round((validTo.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            const coerce = (v: unknown): string | undefined =>
              Array.isArray(v) ? v.join(", ") : typeof v === "string" ? v : undefined;
            resolve({
              valid: true,
              issuer: coerce(cert.issuer?.O) ?? coerce(cert.issuer?.CN) ?? "Unknown",
              subject: coerce(cert.subject?.CN) ?? host,
              validFrom: cert.valid_from,
              validTo: cert.valid_to,
              daysRemaining,
              protocol,
            });
          }
        } catch (err) {
          resolve({ valid: false, error: err instanceof Error ? err.message : "TLS inspection failed" });
        } finally {
          socket.end();
        }
      }
    );
    socket.once("timeout", () => {
      socket.destroy();
      resolve({ valid: false, error: "TLS connection timed out" });
    });
    socket.once("error", (err) => {
      resolve({ valid: false, error: err.message });
    });
  });
}

function parseCookies(setCookieHeaders: string[]) {
  return setCookieHeaders.map((raw) => {
    const parts = raw.split(";").map((p) => p.trim());
    const [nameValue] = parts;
    const name = nameValue.split("=")[0];
    const lower = parts.map((p) => p.toLowerCase());
    const secure = lower.some((p) => p === "secure");
    const httpOnly = lower.some((p) => p === "httponly");
    const sameSitePart = parts.find((p) => p.toLowerCase().startsWith("samesite="));
    return {
      name,
      secure,
      httpOnly,
      sameSite: sameSitePart ? sameSitePart.split("=")[1] : null,
    };
  });
}

export async function checkWebSecurity(targetUrl: string): Promise<WebCheckResult> {
  let url: URL;
  try {
    url = new URL(targetUrl.startsWith("http") ? targetUrl : `https://${targetUrl}`);
  } catch {
    return {
      finalUrl: targetUrl,
      statusCode: null,
      headers: [],
      cookies: [],
      exposedPaths: [],
      tls: null,
      error: "Invalid URL",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url.toString(), {
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "SOC-Sentinel-Scanner/1.0 (+authorized-security-assessment)" },
    });
    clearTimeout(timeout);

    const headerFindings: HeaderFinding[] = SECURITY_HEADERS.map((def) => {
      const value = res.headers.get(def.header) ?? undefined;
      return {
        header: def.header,
        present: Boolean(value),
        value,
        severity: value ? "info" : def.severityIfMissing,
        advice: def.advice,
      };
    });

    const setCookie = res.headers.get("set-cookie");
    const cookies = setCookie ? parseCookies(setCookie.split(/,(?=[^;]+?=)/)) : [];

    const mainHead = await readHead(res, 8192);
    const botChallenge = looksLikeBotChallenge(mainHead);

    // TLS inspection and sensitive-path checks run in parallel to keep the whole
    // scan inside serverless time limits (Netlify's default is ~10 seconds).
    const exposedPaths: { path: string; status: number; risk: "info" | "high" }[] = [];
    const tlsPromise: Promise<TlsInfo | null> =
      url.protocol === "https:" ? getTlsInfo(url.hostname, 443, 3000) : Promise.resolve(null);

    const probe = async (path: string): Promise<{ status: number; head: string } | null> => {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 3000);
      try {
        const r = await fetch(`${url.origin}${path}`, {
          method: "GET",
          redirect: "manual",
          signal: c.signal,
          headers: { "User-Agent": "SOC-Sentinel-Scanner/1.0 (+authorized-security-assessment)" },
        });
        const head = r.status === 200 ? await readHead(r, 4096) : "";
        return { status: r.status, head };
      } catch {
        return null; // unreachable path
      } finally {
        clearTimeout(t);
      }
    };

    // A path that cannot exist: if the server answers 200 anyway it is a "soft 404" site.
    const baselinePromise = probe(`/sentinel-nonexistent-${Math.random().toString(36).slice(2, 10)}`);
    const pathsPromise = Promise.all(SENSITIVE_PATHS.map(async (def) => ({ def, r: await probe(def.path) })));

    const [tls, baseline, probed] = await Promise.all([tlsPromise, baselinePromise, pathsPromise]);
    const softNotFound = baseline?.status === 200;

    if (!botChallenge) {
      for (const { def, r } of probed) {
        if (!r || r.status !== 200) continue;
        if (softNotFound && baseline && r.head === baseline.head) continue; // identical to the generic "not found" page
        if (looksLikeBotChallenge(r.head)) continue;
        if (!def.signature.test(r.head)) continue; // 200 but it is not actually that file
        exposedPaths.push({ path: def.path, status: r.status, risk: def.risk });
      }
    }

    return {
      finalUrl: res.url,
      statusCode: res.status,
      headers: headerFindings,
      cookies,
      exposedPaths,
      tls,
      server: res.headers.get("server") ?? undefined,
      poweredBy: res.headers.get("x-powered-by") ?? undefined,
      botChallenge,
      softNotFound,
    };
  } catch (err) {
    clearTimeout(timeout);
    return {
      finalUrl: url.toString(),
      statusCode: null,
      headers: [],
      cookies: [],
      exposedPaths: [],
      tls: null,
      error: err instanceof Error ? err.message : "Request failed",
    };
  }
}

export type DnsInfo = {
  a: string[];
  aaaa: string[];
  mx: string[];
  ns: string[];
  txt: string[][];
  hasSpf: boolean;
  hasDmarc: boolean;
  error?: string;
};

export async function checkDns(hostname: string): Promise<DnsInfo> {
  const info: DnsInfo = { a: [], aaaa: [], mx: [], ns: [], txt: [], hasSpf: false, hasDmarc: false };
  const safe = async <T,>(p: Promise<T>): Promise<T | null> => {
    try {
      return await p;
    } catch {
      return null;
    }
  };

  const [a, aaaa, mx, ns, txt, dmarc] = await Promise.all([
    safe(dns.resolve4(hostname)),
    safe(dns.resolve6(hostname)),
    safe(dns.resolveMx(hostname)),
    safe(dns.resolveNs(hostname)),
    safe(dns.resolveTxt(hostname)),
    safe(dns.resolveTxt(`_dmarc.${hostname}`)),
  ]);

  info.a = a ?? [];
  info.aaaa = aaaa ?? [];
  info.mx = (mx ?? []).map((r) => r.exchange);
  info.ns = ns ?? [];
  info.txt = txt ?? [];
  info.hasSpf = (txt ?? []).some((rec) => rec.join("").toLowerCase().includes("v=spf1"));
  info.hasDmarc = Boolean(dmarc && dmarc.length > 0);
  return info;
}

export function computeRiskScore(input: {
  ports: PortResult[];
  web: WebCheckResult | null;
  dnsInfo: DnsInfo | null;
  vt?: VtReport | null;
}): { score: number; level: "low" | "medium" | "high" | "critical"; findings: string[] } {
  let score = 0;
  const findings: string[] = [];

  const riskyOpenPorts = input.ports.filter((p) =>
    p.state === "open" && [21, 23, 3389, 445, 5900, 3306, 5432, 6379, 27017, 9200].includes(p.port)
  );
  if (riskyOpenPorts.length) {
    score += riskyOpenPorts.length * 12;
    findings.push(
      `${riskyOpenPorts.length} high-risk service(s) exposed to the internet: ${riskyOpenPorts
        .map((p) => `${p.service} (${p.port})`)
        .join(", ")}`
    );
  }

  const openCount = input.ports.filter((p) => p.state === "open").length;
  if (openCount > 6) {
    score += 10;
    findings.push(`Large attack surface: ${openCount} open ports detected.`);
  }

  // VirusTotal verdict: the strongest single signal we have, so it can dominate the score.
  if (input.vt?.status === "completed" && input.vt.stats) {
    const { malicious, suspicious } = input.vt.stats;
    if (malicious > 0) {
      score += Math.min(70, 35 + malicious * 5);
      findings.push(`VirusTotal: ${malicious} security vendor(s) flag ${input.vt.indicator} as malicious.`);
    }
    if (suspicious > 0) {
      score += Math.min(25, suspicious * 8);
      findings.push(`VirusTotal: ${suspicious} security vendor(s) flag ${input.vt.indicator} as suspicious.`);
    }
    if (malicious === 0 && suspicious === 0) {
      findings.push(`VirusTotal: no security vendor flagged ${input.vt.indicator} (clean).`);
    }
  } else if (input.vt?.status === "queued") {
    findings.push("VirusTotal analysis is still running — refresh the report in a moment for the verdict.");
  } else if (input.vt?.status === "error" && input.vt.error) {
    findings.push(`VirusTotal lookup unavailable: ${input.vt.error}`);
  }

  if (input.web?.botChallenge) {
    findings.push(
      "The site serves a JavaScript bot check to automated clients (common on free hosting such as InfinityFree), so page-level checks such as sensitive-file probing could not be performed."
    );
  }

  if (input.web) {
    const missingHigh = input.web.headers.filter((h) => !h.present && h.severity === "high");
    score += missingHigh.length * 10;
    if (missingHigh.length) findings.push(`Missing critical security headers: ${missingHigh.map((h) => h.header).join(", ")}`);

    const missingMed = input.web.headers.filter((h) => !h.present && h.severity === "medium");
    score += missingMed.length * 5;

    if (input.web.exposedPaths.some((p) => p.risk === "high")) {
      score += 25;
      findings.push(
        `Sensitive file(s) publicly exposed: ${input.web.exposedPaths
          .filter((p) => p.risk === "high")
          .map((p) => p.path)
          .join(", ")}`
      );
    }

    if (input.web.tls && input.web.tls.valid === false) {
      score += 15;
      findings.push(`TLS certificate issue: ${input.web.tls.error ?? "invalid certificate"}`);
    }
    if (input.web.tls?.daysRemaining !== undefined && input.web.tls.daysRemaining < 14) {
      score += 10;
      findings.push(`TLS certificate expiring soon (${input.web.tls.daysRemaining} days remaining).`);
    }

    const insecureCookies = input.web.cookies.filter((c) => !c.secure || !c.httpOnly);
    if (insecureCookies.length) {
      score += insecureCookies.length * 4;
      findings.push(`${insecureCookies.length} cookie(s) missing Secure/HttpOnly flags.`);
    }
  }

  if (input.dnsInfo) {
    if (!input.dnsInfo.hasSpf) {
      score += 6;
      findings.push("No SPF record found — domain is more vulnerable to email spoofing.");
    }
    if (!input.dnsInfo.hasDmarc) {
      score += 6;
      findings.push("No DMARC record found — email spoofing/phishing risk increased.");
    }
  }

  score = Math.min(100, score);
  let level: "low" | "medium" | "high" | "critical" = "low";
  if (score >= 70) level = "critical";
  else if (score >= 40) level = "high";
  else if (score >= 15) level = "medium";

  if (findings.length === 0) findings.push("No significant issues detected in automated checks. Continue manual review.");

  return { score, level, findings };
}
