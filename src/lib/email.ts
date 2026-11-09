// Optional transactional e-mail, used for "confirm your address" and "reset your password" links.
//
// SOC Sentinel runs entirely on your own computer with no server of its own, so sending e-mail means
// calling an outside provider. This uses Resend (resend.com, has a free tier) over plain fetch — no
// extra package needed. Configure RESEND_API_KEY in File > Settings, the same way VT_API_KEY and
// OPENAI_API_KEY are configured.
//
// Without a key, e-mail is simply off: sign-up and sign-in work exactly as before, and the recovery-code
// password reset (src/lib/recovery.ts) keeps working either way — it needs no e-mail service at all.

const DEFAULT_FROM = "SOC Sentinel <onboarding@resend.dev>";

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim());
}

/**
 * The origin to put in e-mail links. Prefers APP_ORIGIN if set, then the port this server was started
 * with (reliable even though the request's own Host header is restricted to 127.0.0.1 by src/proxy.ts),
 * then falls back to the request's own URL.
 */
export function appOrigin(req: Request): string {
  const configured = process.env.APP_ORIGIN?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const port = process.env.PORT?.trim();
  if (port) return `http://127.0.0.1:${port}`;
  try {
    return new URL(req.url).origin;
  } catch {
    return "http://127.0.0.1";
  }
}

type SendArgs = { to: string; subject: string; html: string; text: string };

/** Sends one e-mail via Resend. Never throws: a delivery failure should not break sign-up or a reset request. */
export async function sendEmail({ to, subject, html, text }: SendArgs): Promise<boolean> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return false;
  const from = process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, html, text }),
    });
    if (!res.ok) {
      console.error("SOC Sentinel: e-mail send failed", res.status, await res.text().catch(() => ""));
      return false;
    }
    return true;
  } catch (err) {
    console.error("SOC Sentinel: e-mail send failed", err);
    return false;
  }
}

function layout(heading: string, bodyHtml: string): string {
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:#060a14;padding:32px 20px">
    <div style="max-width:480px;margin:0 auto;background:#0a0f1c;border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:28px">
      <p style="margin:0 0 20px;font-size:13px;font-weight:700;letter-spacing:.06em;color:#34d399;text-transform:uppercase">SOC SENTINEL</p>
      <h1 style="margin:0 0 12px;font-size:18px;color:#ffffff">${heading}</h1>
      ${bodyHtml}
    </div>
  </div>`;
}

function button(href: string, label: string): string {
  return `<p style="margin:20px 0"><a href="${href}" style="display:inline-block;background:#10b981;color:#02140d;font-weight:700;font-size:14px;padding:11px 22px;border-radius:10px;text-decoration:none">${label}</a></p>
    <p style="margin:0 0 4px;font-size:12px;color:#64748b">Or paste this link into your browser:</p>
    <p style="margin:0;font-size:12px;word-break:break-all;color:#94a3b8">${href}</p>`;
}

export function verifyEmailContent(link: string) {
  return {
    subject: "Confirm your e-mail — SOC Sentinel",
    text: `Confirm your e-mail for SOC Sentinel:\n\n${link}\n\nThis link expires in 24 hours. If you did not create this account, you can ignore this e-mail.`,
    html: layout(
      "Confirm your e-mail",
      `<p style="margin:0 0 4px;font-size:14px;color:#cbd5e1">Click the button below to confirm this address for your SOC Sentinel account.</p>
      ${button(link, "Verify e-mail")}
      <p style="margin:16px 0 0;font-size:12px;color:#64748b">This link expires in 24 hours. If you did not create this account, you can ignore this e-mail.</p>`
    ),
  };
}

export function resetPasswordContent(link: string) {
  return {
    subject: "Reset your password — SOC Sentinel",
    text: `Reset your SOC Sentinel password:\n\n${link}\n\nThis link expires in 1 hour. If you did not request this, you can ignore this e-mail — your password will not change.`,
    html: layout(
      "Reset your password",
      `<p style="margin:0 0 4px;font-size:14px;color:#cbd5e1">We got a request to reset the password for this account. Click below to choose a new one.</p>
      ${button(link, "Reset password")}
      <p style="margin:16px 0 0;font-size:12px;color:#64748b">This link expires in 1 hour. If you did not request this, you can ignore this e-mail — your password will not change.</p>`
    ),
  };
}
