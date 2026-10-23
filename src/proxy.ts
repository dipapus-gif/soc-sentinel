import { NextResponse, type NextRequest } from "next/server";

// Password gate for the dashboard and every API route.
// The public landing page ("/") and /api/health stay open.
// Set DASHBOARD_USER and DASHBOARD_PASSWORD in Netlify's environment variables.

function safeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function deny(status: number, message: string, challenge: boolean) {
  return new NextResponse(message, {
    status,
    headers: challenge ? { "WWW-Authenticate": 'Basic realm="SOC Sentinel", charset="UTF-8"' } : undefined,
  });
}

export function proxy(req: NextRequest) {
  // Keep the health check open so uptime monitors can reach it.
  if (req.nextUrl.pathname === "/api/health") return NextResponse.next();

  const user = process.env.DASHBOARD_USER || "admin";
  const password = process.env.DASHBOARD_PASSWORD;

  // Fail closed: if no password is configured, nobody gets in.
  if (!password || password.length < 12) {
    return deny(503, "Dashboard is locked: set DASHBOARD_PASSWORD (12+ characters) in the environment.", false);
  }

  const header = req.headers.get("authorization") || "";
  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      const idx = decoded.indexOf(":");
      const u = decoded.slice(0, idx);
      const p = decoded.slice(idx + 1);
      if (idx >= 0 && safeEqual(u, user) && safeEqual(p, password)) {
        return NextResponse.next();
      }
    } catch {
      // fall through to the challenge
    }
  }
  return deny(401, "Authentication required.", true);
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};
