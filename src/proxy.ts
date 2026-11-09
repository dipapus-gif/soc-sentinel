import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// Sign-in gate for the dashboard and every API route.
// Open to everyone: the landing page ("/"), /login, /signup, /api/health and the
// /api/auth/* endpoints. Everything else needs a valid signed session cookie.
// (Each API route and page also checks the user and filters data by owner, so
// this gate is one layer of protection, not the only one.)

// /api/auth/verify-email and /api/auth/reset-with-token are open too: each is a one-time, e-mailed
// link whose token (not a session cookie) proves who clicked it, and it may be opened on a different
// device or after the session on this one has expired — the same reason /api/auth/reset needs no
// session. /api/auth/forgot-password (which sends that reset link) is necessarily open as well: it is
// how someone who is signed out, and may have forgotten their password, starts that flow.
const OPEN_API = new Set([
  "/api/health",
  "/api/auth/login",
  "/api/auth/signup",
  "/api/auth/logout",
  "/api/auth/reset",
  "/api/auth/verify-email",
  "/api/auth/forgot-password",
  "/api/auth/reset-with-token",
]);
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients and same-origin GETs send none
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  return host === req.headers.get("host") || host === req.headers.get("x-forwarded-host");
}

/**
 * Which Host header values the desktop server answers to.
 * Always: 127.0.0.1 on our port. With phone access on: also a plain private-network IP address (10.x, 172.16-31.x,
 * 192.168.x) on our port. Host names are never accepted, so a website cannot reach this server by pointing its own
 * name at it ("DNS rebinding").
 */
function isAllowedHost(host: string | null): boolean {
  const port = process.env.PORT;
  if (!host || !port) return false;
  if (host === `127.0.0.1:${port}`) return true;
  if (process.env.SOC_ALLOW_LAN !== "1") return false;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):(\d{1,5})$/.exec(host);
  if (!m || m[5] !== port) return false;
  const [a, b, c, d] = m.slice(1, 5).map(Number);
  if ([a, b, c, d].some((n) => n > 255)) return false;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");

  // Desktop app: only answer requests addressed to this server by IP address (see isAllowedHost).
  if (process.env.SOC_DESKTOP === "1" && !isAllowedHost(req.headers.get("host"))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  // Block cross-site form posts / fetches that try to ride on someone's cookie.
  if (isApi && !SAFE_METHODS.has(req.method) && !sameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  if (OPEN_API.has(pathname)) return NextResponse.next();

  const user = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (user) return NextResponse.next();

  if (isApi) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};
