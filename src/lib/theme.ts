// Light / dark / system theme. The choice is saved in localStorage and applied as data-theme on <html>.
// The inline script in app/layout.tsx applies it before the first paint so there is no flash.

export type ThemeMode = "light" | "dark" | "system";

export const THEME_KEY = "soc-theme";
export const THEME_EVENT = "soc-theme-change";

export function readThemeMode(): ThemeMode {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === "light" || v === "dark" || v === "system") return v;
  } catch {
    /* storage can be blocked */
  }
  return "system";
}

export function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "system") {
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  return mode;
}

export function applyTheme(mode: ThemeMode) {
  const resolved = resolveTheme(mode);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

export function saveThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    /* still applies for this session */
  }
  applyTheme(mode);
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** Runs in <head> before first paint. Keep it tiny and dependency-free. */
export const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem("${THEME_KEY}");if(m!=="light"&&m!=="dark")m="system";var l=m==="light"||(m==="system"&&window.matchMedia("(prefers-color-scheme: light)").matches);var t=l?"light":"dark";document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){}})();`;
