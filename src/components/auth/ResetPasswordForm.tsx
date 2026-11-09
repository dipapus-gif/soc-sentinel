"use client";

import Link from "next/link";
import { useState } from "react";
import RecoveryCodeBox from "@/components/auth/RecoveryCodeBox";
import { AuthBrand, authInput } from "@/components/auth/AuthForm";

/** The page opened from the "reset your password" e-mail link (see /api/auth/forgot-password). */
export default function ResetPasswordForm({ token }: { token: string }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ email: string; recoveryCode: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-with-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        setBusy(false);
        return;
      }
      setResult({ email: data.email, recoveryCode: String(data.recoveryCode) });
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
        {result ? (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0f1c] p-6">
            <div>
              <h1 className="text-xl font-bold text-white">Password changed</h1>
              <p className="mt-1 text-xs text-slate-500">Your old recovery code no longer works. Save this new one.</p>
            </div>
            <RecoveryCodeBox code={result.recoveryCode} email={result.email} />
            <Link
              href="/login"
              className="block w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-center text-sm font-semibold text-black transition hover:bg-emerald-400"
            >
              Go to sign in
            </Link>
          </div>
        ) : !token ? (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0f1c] p-6 text-center">
            <h1 className="text-xl font-bold text-white">Link missing a token</h1>
            <p className="text-xs text-slate-500">Open this page from the link in the reset e-mail, or request a new one.</p>
            <Link href="/forgot-password" className="font-semibold text-emerald-300 hover:underline">
              Back to reset password
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0f1c] p-6">
            <div>
              <h1 className="text-xl font-bold text-white">Choose a new password</h1>
              <p className="mt-1 text-xs text-slate-500">This link works once and expires an hour after it was sent.</p>
            </div>

            <label className="block text-xs font-medium text-slate-400">
              New password
              <input
                className={`${authInput} mt-1`}
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                minLength={10}
                autoFocus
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

            <p className="text-center text-xs text-slate-500">
              <Link href="/login" className="font-semibold text-emerald-300 hover:underline">
                Back to sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
