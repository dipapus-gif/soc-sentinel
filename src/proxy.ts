import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// Sign-in gate for the dashboard and every API route.
// Open to everyone: the landing page ("/"), /login, /signup, /api/health and the
// /api/auth/* endpoints. Everything else needs a valid signed session cookie.
// (Each API route and page also checks the user and filters data by owner, so
// this gate is one layer of protection, not the only one.)

const OPEN_API = new Set(["/api/health", "/api/auth/login", "/api/auth/signup", "/api/auth/logout", "/api/auth/reset"]);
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

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");

  // Desktop app: only answer requests addressed to the local server itself. This blocks "DNS rebinding",
  // where a website tricks the browser into talking to a local port under the attacker's own hostname.
  if (process.env.SOC_DESKTOP === "1") {
    const host = req.headers.get("host");
    if (host !== `127.0.0.1:${process.env.PORT}`) {
      return new NextResponse("Forbidden", { status: 403 });
    }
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
