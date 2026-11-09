"use client";

import Link from "next/link";
import { useState } from "react";
import RecoveryCodeBox from "@/components/auth/RecoveryCodeBox";

type Mode = "login" | "signup";

export const authInput =
  "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none";

/** The SOC Sentinel logo and name, shown above the sign-in forms. */
export function AuthBrand() {
  return (
    <div className="mb-6 flex items-center justify-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" className="h-10 w-10 rounded-xl" />
      <span className="text-lg font-bold tracking-wide text-white">SOC SENTINEL</span>
    </div>
  );
}

export default function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [verificationEmailSent, setVerificationEmailSent] = useState(false);
  const [saved, setSaved] = useState(false);
  const isSignup = mode === "signup";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isSignup ? { name, email, password } : { email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        setBusy(false);
        return;
      }
      if (isSignup && typeof data.recoveryCode === "string") {
        // The account exists and is signed in; show the recovery code before going on.
        setRecoveryCode(data.recoveryCode);
        setVerificationEmailSent(Boolean(data.verificationEmailSent));
        setBusy(false);
        return;
      }
      // Full page load so the server sees the new cookie.
      window.location.assign(next);
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  if (recoveryCode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060a14]/90 px-4 text-slate-200">
        <div className="w-full max-w-sm">
          <AuthBrand />
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0f1c] p-6">
            <div>
              <h1 className="text-xl font-bold text-white">Account created</h1>
              <p className="mt-1 text-xs text-slate-500">One more step: save your recovery code.</p>
            </div>
            <RecoveryCodeBox code={recoveryCode} email={email} />
            {verificationEmailSent && (
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                We sent a confirmation link to {email}. Click it any time to verify this address — you can use
                SOC Sentinel either way.
              </p>
            )}
            <label className="flex items-start gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="mt-0.5" />
              I have saved my recovery code.
            </label>
            <button
              type="button"
              disabled={!saved}
              onClick={() => window.location.assign(next)}
              className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-40"
            >
              Continue to dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060a14]/90 px-4 text-slate-200">
      <div className="w-full max-w-sm">
        <AuthBrand />
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0f1c] p-6">
          <div>
            <h1 className="text-xl font-bold text-white">{isSignup ? "Create your account" : "Sign in"}</h1>
            <p className="mt-1 text-xs text-slate-500">
              {isSignup
                ? "Your data stays on this computer, protected by this account."
                : "Welcome back. Sign in to see your workspace."}
            </p>
          </div>

          {isSignup && (
            <label className="block text-xs font-medium text-slate-400">
              Name
              <input
                className={`${authInput} mt-1`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={60}
                required
              />
            </label>
          )}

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
            Password
            <input
              className={`${authInput} mt-1`}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignup ? "new-password" : "current-password"}
              minLength={isSignup ? 10 : undefined}
              required
            />
            {isSignup && <span className="mt-1 block text-[11px] text-slate-500">At least 10 characters.</span>}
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
            {busy ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
          </button>

          {!isSignup && (
            <p className="text-center text-xs">
              <Link href="/forgot-password" className="text-slate-400 hover:text-emerald-300 hover:underline">
                Forgot your password?
              </Link>
            </p>
          )}

          <p className="text-center text-xs text-slate-500">
            {isSignup ? "Already have an account? " : "New here? "}
            <Link
              href={isSignup ? `/login?next=${encodeURIComponent(next)}` : `/signup?next=${encodeURIComponent(next)}`}
              className="font-semibold text-emerald-300 hover:underline"
            >
              {isSignup ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </form>
        <p className="mt-4 text-center text-[11px] text-slate-600">
          Authorized use only. Scan and test only assets you own or are explicitly authorized to assess.
        </p>
      </div>
    </div>
  );
}
