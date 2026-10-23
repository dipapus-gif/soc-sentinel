"use client";

import { useRef, useState, useEffect } from "react";
import { Bot, Send, X, Sparkles } from "lucide-react";
import clsx from "clsx";

type Msg = { role: "user" | "assistant"; content: string };

export default function CopilotWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "Hi, I'm Sentinel 🤖 — your AI SOC co-pilot. Ask me about MITRE ATT&CK techniques, incident triage, SIEM queries, or vulnerability remediation.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await res.json();
      setMessages((m) => [...m, { role: "assistant", content: data.reply ?? "Sorry, something went wrong." }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Network error contacting the co-pilot." }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-slate-950 shadow-[0_8px_30px_rgba(16,185,129,0.4)] transition hover:scale-105"
        aria-label="Toggle AI Co-Pilot"
      >
        {open ? <X className="h-6 w-6" /> : <Bot className="h-6 w-6" />}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-40 flex h-[32rem] w-[22rem] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b1120] shadow-2xl sm:w-96">
          <div className="flex items-center gap-2 border-b border-white/10 bg-emerald-500/10 px-4 py-3">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <div>
              <p className="text-sm font-semibold text-white">Sentinel AI Co-Pilot</p>
              <p className="text-[11px] text-emerald-300/80">SOC analysis assistant</p>
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
            {messages.map((m, i) => (
              <div key={i} className={clsx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={clsx(
                    "max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm leading-relaxed",
                    m.role === "user" ? "bg-emerald-500 text-slate-950" : "bg-white/5 text-slate-200"
                  )}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-xl bg-white/5 px-3 py-2 text-sm text-slate-400">Sentinel is typing…</div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <div className="flex items-center gap-2 border-t border-white/10 p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Ask about T1566, SQLi, incident triage…"
              className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              onClick={send}
              disabled={loading}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-slate-950 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
