"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, X } from "lucide-react";
import type { NotificationItem, Severity } from "@/app/api/notifications/route";

const POLL_MS = 20_000;
const SEEN_KEY = "soc-notif-seen"; // ISO time of the newest item the user has looked at
const OS_KEY = "soc-notif-os"; // "1" = also show desktop (system) notifications

const DOT: Record<Severity, string> = {
  critical: "bg-rose-500",
  high: "bg-orange-500",
  medium: "bg-amber-400",
  low: "bg-sky-400",
};

function load(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the bell still works for this session */
  }
}

function timeAgo(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export default function NotificationBell() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState("");
  const [osOn, setOsOn] = useState(false);
  const [osBlocked, setOsBlocked] = useState(false);
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const known = useRef<Set<string> | null>(null); // null until the first fetch, so old items never pop up
  const osOnRef = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Read saved preferences once the page is on screen (localStorage does not exist on the server).
    /* eslint-disable react-hooks/set-state-in-effect */
    setSeenAt(load(SEEN_KEY));
    const wanted = load(OS_KEY) === "1";
    const granted = typeof Notification !== "undefined" && Notification.permission === "granted";
    setOsOn(wanted && granted);
    setOsBlocked(typeof Notification !== "undefined" && Notification.permission === "denied");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    osOnRef.current = osOn;
  }, [osOn]);

  const announce = useCallback(
    (fresh: NotificationItem[]) => {
      // Only interrupt for things that need attention; routine items still show up in the list and badge.
      const urgent = fresh.filter((n) => n.severity === "critical" || n.severity === "high").slice(0, 3);
      if (urgent.length === 0) return;
      setToasts((t) => [...urgent, ...t].slice(0, 4));
      for (const n of urgent) setTimeout(() => setToasts((t) => t.filter((x) => x.id !== n.id)), 8000);

      if (osOnRef.current && typeof Notification !== "undefined" && Notification.permission === "granted") {
        for (const n of urgent) {
          try {
            const note = new Notification(n.title, { body: n.body, tag: n.id });
            note.onclick = () => {
              window.focus();
              router.push(n.href);
            };
          } catch {
            /* some platforms refuse; the in-app popup above still shows */
          }
        }
      }
    },
    [router]
  );

  useEffect(() => {
    let stopped = false;
    async function poll() {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok || stopped) return;
        const data = (await res.json()) as { notifications: NotificationItem[] };
        const list = data.notifications ?? [];
        if (known.current === null) {
          known.current = new Set(list.map((n) => n.id));
        } else {
          const fresh = list.filter((n) => !known.current!.has(n.id));
          fresh.forEach((n) => known.current!.add(n.id));
          if (fresh.length) announce(fresh);
        }
        setItems(list);
      } catch {
        /* offline or server restarting: try again next time */
      }
    }
    poll();
    const timer = setInterval(poll, POLL_MS);
    const onFocus = () => poll();
    window.addEventListener("focus", onFocus);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [announce]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = items.filter((n) => !seenAt || n.createdAt > seenAt).length;

  function markAllRead() {
    if (items.length === 0) return;
    const newest = items[0].createdAt;
    setSeenAt(newest);
    save(SEEN_KEY, newest);
  }

  async function toggleOs() {
    if (osOn) {
      setOsOn(false);
      save(OS_KEY, "0");
      return;
    }
    if (typeof Notification === "undefined") return setOsBlocked(true);
    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission === "granted") {
      setOsOn(true);
      setOsBlocked(false);
      save(OS_KEY, "1");
      try {
        new Notification("SOC Sentinel alerts are on", { body: "You will see critical and high severity alerts here." });
      } catch {
        /* ignore */
      }
    } else {
      setOsBlocked(true);
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative rounded-lg p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-white/10 bg-[#0b1120] shadow-2xl sm:w-96">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 className="text-sm font-semibold text-white">Notifications</h2>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unread === 0}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 disabled:text-slate-500"
            >
              Mark all read
            </button>
          </div>

          <ul className="max-h-96 divide-y divide-white/5 overflow-y-auto">
            {items.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-slate-400">
                Nothing yet. New incidents, SIEM alerts and finished scans will show up here.
              </li>
            )}
            {items.map((n) => {
              const isNew = !seenAt || n.createdAt > seenAt;
              return (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => setOpen(false)}
                    className="flex gap-3 px-4 py-3 transition hover:bg-white/5"
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[n.severity]}`} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-sm ${isNew ? "font-semibold text-white" : "text-slate-300"}`}>
                        {n.title}
                      </span>
                      <span className="block truncate text-xs text-slate-400">{n.body}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-500">{timeAgo(n.createdAt)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-white/10 px-4 py-3">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-slate-300">
              <span className="flex items-center gap-2">
                {osOn ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                Desktop alerts for critical and high
              </span>
              <input type="checkbox" checked={osOn} onChange={toggleOs} className="h-4 w-4 accent-emerald-500" />
            </label>
            {osBlocked && (
              <p className="mt-2 text-[11px] text-amber-300">
                Notifications are blocked by your system. Allow them for SOC Sentinel in your system settings, then try again.
              </p>
            )}
          </div>
        </div>
      )}

      {/* In-app popups for new critical / high items */}
      <div className="pointer-events-none fixed right-4 top-16 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {toasts.map((n) => (
          <div
            key={n.id}
            role="alert"
            className="pointer-events-auto flex gap-3 rounded-xl border border-white/10 bg-[#0b1120] p-3 shadow-2xl"
          >
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[n.severity]}`} />
            <Link href={n.href} onClick={() => setToasts((t) => t.filter((x) => x.id !== n.id))} className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-white">{n.title}</span>
              <span className="block truncate text-xs text-slate-400">{n.body}</span>
            </Link>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setToasts((t) => t.filter((x) => x.id !== n.id))}
              className="text-slate-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
