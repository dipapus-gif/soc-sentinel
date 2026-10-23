import dns from "node:dns/promises";
import net from "node:net";

// Refuse to probe internal / private / loopback / link-local addresses so the
// scanner and "test connection" button cannot be used to reach internal
// services or cloud metadata endpoints (SSRF).

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, o) => (acc << 8) + Number(o), 0) >>> 0;
}

const BLOCKED_V4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const n = ipv4ToInt(ip);
    return BLOCKED_V4.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (n & mask) === (ipv4ToInt(base) & mask);
    });
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    if (l === "::1" || l === "::") return true;
    if (l.startsWith("fe80") || l.startsWith("fc") || l.startsWith("fd")) return true;
    const mapped = l.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    return false;
  }
  return true;
}

/** Throws if the host is unresolvable or points at a non-public address. */
export async function assertPublicHost(hostname: string): Promise<void> {
  const host = hostname.trim().toLowerCase();
  if (!host) throw new Error("Host is required.");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Internal hostnames cannot be scanned.");
  }
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new Error("Private or internal IP addresses cannot be scanned.");
    return;
  }
  let addrs: string[] = [];
  try {
    const res = await dns.lookup(host, { all: true });
    addrs = res.map((r) => r.address);
  } catch {
    throw new Error("Host could not be resolved.");
  }
  if (addrs.length === 0 || addrs.some(isPrivateAddress)) {
    throw new Error("This host resolves to a private or internal address and cannot be scanned.");
  }
}
