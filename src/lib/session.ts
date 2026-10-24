// Signed session cookies using only Web Crypto (HMAC-SHA256), so this file works
// in the proxy (middleware) and in route handlers without any extra packages.
//
// Token format:  base64url(JSON payload) + "." + base64url(HMAC-SHA256 signature)
// The payload holds the user's id, email, name and an expiry time. Changing any
// byte invalidates the signature, and AUTH_SECRET never leaves the server.

export const SESSION_COOKIE = "soc_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionUser = { id: number; email: string; name: string };

type Payload = { uid: number; email: string; name: string; exp: number };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** Returns the signing secret, or null when it is missing or too short (fail closed). */
export function getAuthSecret(): string | null {
  const secret = process.env.AUTH_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

async function hmacKey(secret: string, usage: "sign" | "verify"): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

export async function signSession(user: SessionUser): Promise<string> {
  const secret = getAuthSecret();
  if (!secret) throw new Error("AUTH_SECRET must be set to a random string of 32+ characters.");
  const payload: Payload = {
    uid: user.id,
    email: user.email,
    name: user.name,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const body = toB64Url(encoder.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret, "sign"), encoder.encode(body));
  return `${body}.${toB64Url(new Uint8Array(sig))}`;
}

/** Returns the signed-in user, or null for a missing, tampered or expired token. */
export async function verifySession(token: string | null | undefined): Promise<SessionUser | null> {
  const secret = getAuthSecret();
  if (!secret || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const sigBytes = fromB64Url(sig);
  if (!sigBytes) return null;
  const ok = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret, "verify"),
    sigBytes as unknown as BufferSource,
    encoder.encode(body)
  );
  if (!ok) return null;
  const bodyBytes = fromB64Url(body);
  if (!bodyBytes) return null;
  try {
    const p = JSON.parse(decoder.decode(bodyBytes)) as Payload;
    if (!Number.isInteger(p.uid) || typeof p.email !== "string" || typeof p.name !== "string") return null;
    if (typeof p.exp !== "number" || p.exp < Math.floor(Date.now() / 1000)) return null;
    return { id: p.uid, email: p.email, name: p.name };
  } catch {
    return null;
  }
}
