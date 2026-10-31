"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyTheme, readThemeMode, saveThemeMode, THEME_EVENT, type ThemeMode } from "@/lib/theme";

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const ORDER: ThemeMode[] = ["light", "dark", "system"];
const LABEL: Record<ThemeMode, string> = { light: "Light", dark: "Dark", system: "System" };

/** One button that cycles Light -> Dark -> System. */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  const mode = useSyncExternalStore(subscribe, readThemeMode, () => "system" as ThemeMode);

  // In "System" mode, follow the operating system when it switches between light and dark.
  useEffect(() => {
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
  const Icon = mode === "light" ? Sun : mode === "dark" ? Moon : Monitor;

  return (
    <button
      type="button"
      onClick={() => saveThemeMode(next)}
      title={`Theme: ${LABEL[mode]} (click for ${LABEL[next]})`}
      aria-label={`Theme: ${LABEL[mode]}. Switch to ${LABEL[next]}.`}
      className={`flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-white ${className}`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span className="hidden md:inline">{LABEL[mode]}</span>
    </button>
  );
}
