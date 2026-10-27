"use client";

import { useState } from "react";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import RecoveryCodeBox from "@/components/auth/RecoveryCodeBox";

const input =
  "mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none";
const card = "space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5";
const primary =
  "flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50";

export default function AccountPanel({ email, hasRecovery }: { email: string; hasRecovery: boolean }) {
  // Change password
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwDone, setPwDone] = useState(false);

  // Recovery code
  const [rcPassword, setRcPassword] = useState("");
  const [rcBusy, setRcBusy] = useState(false);
  const [rcError, setRcError] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [hasCode, setHasCode] = useState(hasRecovery);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError("");
    setPwDone(false);
    if (next !== confirm) {
      setPwError("The two new passwords do not match.");
      return;
    }
    setPwBusy(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwError(data.error || "Could not change the password.");
        return;
      }
      setPwDone(true);
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch {
      setPwError("Network error. Please try again.");
    } finally {
      setPwBusy(false);
    }
  }

  async function newRecoveryCode(e: React.FormEvent) {
    e.preventDefault();
    setRcError("");
    setRcBusy(true);
    try {
      const res = await fetch("/api/account/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: rcPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRcError(data.error || "Could not create a recovery code.");
        return;
      }
      setCode(String(data.recoveryCode));
      setHasCode(true);
      setRcPassword("");
    } catch {
      setRcError("Network error. Please try again.");
    } finally {
      setRcBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <form onSubmit={newRecoveryCode} className={card}>
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">Recovery code</h2>
        </div>
        <p className="text-xs text-slate-400">
          {hasCode
            ? "You have a recovery code. It lets you reset a forgotten password from the sign-in screen. Creating a new one makes the old one stop working."
            : "You have no recovery code yet, so a forgotten password cannot be reset. Create one now and keep it somewhere safe."}
        </p>

        {code ? (
          <RecoveryCodeBox code={code} email={email} />
        ) : (
          <>
            <label className="block text-xs font-medium text-slate-400">
              Confirm with your current password
              <input
                className={input}
                type="password"
                value={rcPassword}
                onChange={(e) => setRcPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
            {rcError && <p className="text-xs text-rose-400">{rcError}</p>}
            <button type="submit" disabled={rcBusy} className={`${primary} w-full`}>
              {rcBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {hasCode ? "Create a new recovery code" : "Create my recovery code"}
            </button>
          </>
        )}
      </form>

      <form onSubmit={changePassword} className={card}>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">Change password</h2>
        </div>
        <label className="block text-xs font-medium text-slate-400">
          Current password
          <input
            className={input}
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <label className="block text-xs font-medium text-slate-400">
          New password (at least 10 characters)
          <input
            className={input}
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            minLength={10}
            required
          />
        </label>
        <label className="block text-xs font-medium text-slate-400">
          Confirm new password
          <input
            className={input}
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        {pwError && <p className="text-xs text-rose-400">{pwError}</p>}
        {pwDone && <p className="text-xs text-emerald-400">Password changed.</p>}
        <button type="submit" disabled={pwBusy} className={`${primary} w-full`}>
          {pwBusy && <Loader2 className="h-4 w-4 animate-spin" />}
          Change password
        </button>
      </form>
    </div>
  );
}
