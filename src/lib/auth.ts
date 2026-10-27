import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSession,
  verifySession,
  type SessionUser,
} from "@/lib/session";

export type { SessionUser };

/** The signed-in user for this request, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

/** For server pages: send visitors who are not signed in to the login page. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export function unauthorized() {
  return Response.json({ error: "Authentication required" }, { status: 401 });
}

// The desktop app is served over plain http on 127.0.0.1, where a "Secure" cookie would not be stored reliably.
const SECURE_COOKIES = process.env.NODE_ENV === "production" && process.env.SOC_DESKTOP !== "1";

export async function startSession(user: SessionUser) {
  const token = await signSession(user);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: SECURE_COOKIES,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function endSession() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: SECURE_COOKIES,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Key used to rate limit sign-in attempts. The app only talks to this computer, so there is a single source;
 * request headers such as X-Forwarded-For are deliberately NOT trusted (anyone could fake them to dodge the limit).
 */
export function clientIp(_req: Request): string {
  return "local";
}

/** Only allow redirects back into this site, never to another origin. */
export function safeNextPath(input: unknown): string {
  if (typeof input !== "string") return "/dashboard";
  if (!input.startsWith("/") || input.startsWith("//") || input.includes("\\")) return "/dashboard";
  return input;
}
