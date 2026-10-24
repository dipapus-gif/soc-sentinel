import { db } from "@/db";
import { threatIntel } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const rows = await db
    .select()
    .from(threatIntel)
    .where(eq(threatIntel.userId, user.id))
    .orderBy(desc(threatIntel.lastSeen))
    .limit(200);
  return Response.json({ items: rows });
}

const THREAT_TYPES = ["botnet", "phishing", "ransomware", "c2", "malware", "scanner", "credential-stuffing"];
const SEVERITIES = ["low", "medium", "high", "critical"];
// These indicators are randomly generated demo data, NOT real threat intelligence.
// They are labelled as such so nobody blocklists them by mistake.
const SOURCES = ["SAMPLE DATA (simulated)"];
const MITRE_BY_TYPE: Record<string, string[]> = {
  botnet: ["T1071", "T1105"],
  phishing: ["T1566"],
  ransomware: ["T1486", "T1562"],
  c2: ["T1071", "T1041"],
  malware: ["T1105", "T1059"],
  scanner: ["T1595", "T1046"],
  "credential-stuffing": ["T1110", "T1078"],
};

function randomIp() {
  return `${rnd(1, 223)}.${rnd(0, 255)}.${rnd(0, 255)}.${rnd(1, 254)}`;
}
function rnd(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick<T>(arr: T[]): T {
  return arr[rnd(0, arr.length - 1)];
}

const DOMAIN_WORDS = ["secure", "login", "update", "verify", "account", "support", "mail", "cloud", "billing", "portal"];
const TLDS = [".ru", ".cn", ".top", ".xyz", ".info", ".click", ".cc"];

function randomDomain() {
  return `${pick(DOMAIN_WORDS)}-${pick(DOMAIN_WORDS)}${rnd(10, 999)}${pick(TLDS)}`;
}

function randomHash() {
  const chars = "abcdef0123456789";
  return Array.from({ length: 64 }, () => chars[rnd(0, chars.length - 1)]).join("");
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const limit = await rateLimit(`intel:${user.id}`, 30, 60 * 60);
  if (!limit.ok) return tooManyRequests(limit, "requests");
  const body = await req.json().catch(() => ({}));
  const count = Math.min(Number(body.count) || 6, 20);

  const rows = Array.from({ length: count }).map(() => {
    const threatType = pick(THREAT_TYPES);
    const indicatorType = pick(["ip", "domain", "hash"] as const);
    const indicator =
      indicatorType === "ip" ? randomIp() : indicatorType === "domain" ? randomDomain() : randomHash();
    const severity = pick(SEVERITIES);
    return {
      userId: user.id,
      indicator,
      indicatorType,
      threatType,
      severity,
      confidence: rnd(45, 98),
      source: pick(SOURCES),
      description: `Simulated ${threatType.replace("-", " ")} sample. Not real threat intelligence.`,
      mitreTechniques: MITRE_BY_TYPE[threatType] ?? [],
      firstSeen: new Date(Date.now() - rnd(0, 20) * 86400000),
      lastSeen: new Date(Date.now() - rnd(0, 6) * 3600000),
      active: true,
    };
  });

  const inserted = await db.insert(threatIntel).values(rows).returning();
  return Response.json({ items: inserted }, { status: 201 });
}
