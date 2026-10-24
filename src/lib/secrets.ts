import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

// Encrypts third-party credentials (SIEM tokens) before they are stored.
// AES-256-GCM, key derived from TOKEN_ENCRYPTION_KEY (or AUTH_SECRET).
// Stored format:  enc:v1:<iv b64>:<tag b64>:<ciphertext b64>
// Values saved before encryption existed (no "enc:v1:" prefix) are returned as-is.

const PREFIX = "enc:v1:";

function key(): Buffer {
  const secret = process.env.TOKEN_ENCRYPTION_KEY || process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET (or TOKEN_ENCRYPTION_KEY) must be set to 32+ random characters.");
  }
  return Buffer.from(hkdfSync("sha256", secret, "soc-sentinel", "siem-token-v1", 32));
}

export function encryptSecret(plain: string): string {
  if (!plain) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `${PREFIX}${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${data.toString("base64")}`;
}

export function decryptSecret(stored: string): string {
  if (!stored) return "";
  if (!stored.startsWith(PREFIX)) return stored; // legacy plaintext value
  const [iv, tag, data] = stored.slice(PREFIX.length).split(":");
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return ""; // wrong key or tampered value: behave as "no token"
  }
}

/** What the browser is allowed to see: only whether a token exists. */
export function maskSecret(stored: string): string {
  return stored ? "••••••••" : "";
}
