"use client";

import { useState } from "react";
import { Check, Copy, Download, KeyRound } from "lucide-react";

/** Shows a one-time recovery code with Copy and Download buttons. The code cannot be shown again later. */
export default function RecoveryCodeBox({ code, email }: { code: string; email?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the code is selectable text, so it can still be copied by hand */
    }
  }

  function download() {
    const text = [
      "SOC Sentinel recovery code",
      email ? `Account: ${email}` : "",
      "",
      code,
      "",
      "Use this on the sign-in screen (Forgot password?) if you lose your password.",
      "Each code works once. Keep this file somewhere safe and private.",
      "",
    ]
      .filter((line, i, all) => line !== "" || all[i - 1] !== "")
      .join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "soc-sentinel-recovery-code.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  const button =
    "flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/5";

  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-amber-200">
        <KeyRound className="h-4 w-4" /> Your recovery code
      </div>
      <code className="block select-all break-all rounded-lg bg-black/40 px-3 py-3 text-center font-mono text-base tracking-wider text-white">
        {code}
      </code>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={button}>
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" onClick={download} className={button}>
          <Download className="h-3.5 w-3.5" /> Download
        </button>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-amber-200/80">
        Save it somewhere safe now. It is the only way to reset a forgotten password, and it is shown just once.
        Using it creates a new code.
      </p>
    </div>
  );
}
