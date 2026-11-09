"use client";

import Link from "next/link";
import { useState } from "react";
import RecoveryCodeBox from "@/components/auth/RecoveryCodeBox";
import { AuthBrand, authInput } from "@/components/auth/AuthForm";

export default function ForgotPasswordForm() {
  const [mode, setMode] = useState<"code" | "email">("code");
  const [email, setEmail] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);

  async function submitEmailLink(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        setBusy(false);
        return;
      }
      setLinkSent(true);
      setBusy(false);
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, recoveryCode, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        setBusy(false);
        return;
      }
      setNewCode(String(data.recoveryCode));
      setBusy(false);
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060a14]/90 px-4 text-slate-200">
      <div className="w-full max-w-sm">
        <AuthBrand />
        {newCode ? (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0f1c] p-6">
            <div>
              <h1 className="text-xl font-bold text-white">Password changed</h1>
              <p className="mt-1 text-xs text-slate-500">
                Your old recovery code no longer works. Save this new one.
              </p>
            </div>
            <RecoveryCodeBox code={newCode} email={email.trim().toLowerCase()} />
            <Link
              href="/login"
              className="block w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-center text-sm font-semibold text-black transition hover:bg-emerald-400"
            >
              Go to sign in
            </Link>
          </div>
        ) : linkSent ? (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0f1c] p-6 text-center">
            <h1 className="text-xl font-bold text-white">Check your e-mail</h1>
            <p className="text-xs text-slate-500">
              If an account exists for <span className="font-medium text-slate-300">{email.trim()}</span>, a link to reset
              its password is on its way. It expires in 1 hour.
            </p>
            <button
              type="button"
              onClick={() => setLinkSent(false)}
              className="text-xs font-semibold text-emerald-300 hover:underline"
            >
              Use a different email or recovery code instead
            </button>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0f1c] p-6">
            <div>
              <h1 className="text-xl font-bold text-white">Reset your password</h1>
              <p className="mt-1 text-xs text-slate-500">
                {mode === "code"
                  ? "Enter the recovery code you saved when you created your account (or last reset your password)."
                  : "We'll e-mail you a link to choose a new password."}
              </p>
            </div>

            <div className="flex rounded-lg border border-white/10 bg-white/5 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode("code");
                  setError("");
                }}
                className={`flex-1 rounded-md px-3 py-1.5 transition ${
                  mode === "code" ? "bg-emerald-500 text-black" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Recovery code
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("email");
                  setError("");
                }}
                className={`flex-1 rounded-md px-3 py-1.5 transition ${
                  mode === "email" ? "bg-emerald-500 text-black" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                E-mail me a link
              </button>
            </div>

            {mode === "email" ? (
              <form onSubmit={submitEmailLink} className="space-y-4">
                <label className="block text-xs font-medium text-slate-400">
                  Email
                  <input
                    className={`${authInput} mt-1`}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    autoFocus
                    required
                  />
                </label>

                {error && (
                  <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-60"
                >
                  {busy ? "Please wait…" : "Send reset link"}
                </button>
                <p className="rounded-lg bg-white/[0.03] p-3 text-[11px] leading-relaxed text-slate-500">
                  Needs e-mail configured on this computer (RESEND_API_KEY in File &gt; Settings). No email set up? Use
                  your recovery code instead.
                </p>
              </form>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <label className="block text-xs font-medium text-slate-400">
                  Email
                  <input
                    className={`${authInput} mt-1`}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </label>

                <label className="block text-xs font-medium text-slate-400">
                  Recovery code
                  <input
                    className={`${authInput} mt-1 font-mono tracking-wider`}
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={64}
                    required
                  />
                </label>

                <label className="block text-xs font-medium text-slate-400">
                  New password
                  <input
                    className={`${authInput} mt-1`}
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={10}
                    required
                  />
                  <span className="mt-1 block text-[11px] text-slate-500">At least 10 characters.</span>
                </label>

                <label className="block text-xs font-medium text-slate-400">
                  Confirm new password
                  <input
                    className={`${authInput} mt-1`}
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </label>

                {error && (
                  <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-60"
                >
                  {busy ? "Please wait…" : "Reset password"}
                </button>
                <p className="rounded-lg bg-white/[0.03] p-3 text-[11px] leading-relaxed text-slate-500">
                  Lost your recovery code too? Try the &quot;E-mail me a link&quot; tab above if e-mail is set up, or start fresh by
                  closing the app and deleting the <span className="font-mono">data</span> folder (File &gt; Open data
                  folder) — that erases all saved customers, scans and incidents.
                </p>
              </form>
            )}

            <p className="text-center text-xs text-slate-500">
              <Link href="/login" className="font-semibold text-emerald-300 hover:underline">
                Back to sign in
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
