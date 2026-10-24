"use client";

import Link from "next/link";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";

type Mode = "login" | "signup";

export default function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
      // Full page load so the server sees the new cookie.
      window.location.assign(next);
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none";

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060a14] px-4 text-slate-200">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2">
          <ShieldCheck className="h-8 w-8 text-emerald-400" />
          <span className="text-lg font-bold tracking-wide text-white">SOC SENTINEL</span>
        </Link>
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-white/10 bg-[#0a0f1c] p-6">
          <div>
            <h1 className="text-xl font-bold text-white">{isSignup ? "Create your account" : "Sign in"}</h1>
            <p className="mt-1 text-xs text-slate-500">
              {isSignup
                ? "Your scans, incidents and integrations are private to your account."
                : "Welcome back. Sign in to see your workspace."}
            </p>
          </div>

          {isSignup && (
            <label className="block text-xs font-medium text-slate-400">
              Name
              <input
                className={`${input} mt-1`}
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
              className={`${input} mt-1`}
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
              className={`${input} mt-1`}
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
