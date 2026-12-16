"use client";

import { createContext, useContext, useState } from "react";
import { useJobSearchLanguage } from "./JobSearchLanguageProvider";

export type Theme = "light" | "dark" | "system";
const ThemeContext = createContext<{ theme: Theme; setTheme: (value: Theme) => void } | null>(null);

export function ThemeProvider({ initial, children }: { initial: Theme; children: React.ReactNode }) {
  const [theme, setTheme] = useState(initial);
  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function ThemePicker() {
  const thai = useJobSearchLanguage() === "th";
  const context = useContext(ThemeContext);
  const theme = context?.theme ?? "system";
  const labels = thai
    ? { light: "สว่าง", dark: "มืด", system: "ตามระบบ" }
    : { light: "Light", dark: "Dark", system: "System" };

  function choose(value: string) {
    if (value !== "dark" && value !== "light" && value !== "system") return;
    document.cookie = `board-theme=${value}; Path=/; SameSite=Lax; Max-Age=31536000`;
    document.documentElement.dataset.theme = value;
    context?.setTheme(value);
  }

  return (
    <label className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-900 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald-500" title={labels[theme]}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {theme === "system" && <path d="M3 4h18v13H3zM12 17v3m-4 0h8" />}
        {theme === "dark" && <path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z" />}
        {theme === "light" && <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>}
      </svg>
      <select aria-label={thai ? "ธีม" : "Theme"} value={theme} onChange={event => choose(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        <option value="light">{labels.light}</option>
        <option value="dark">{labels.dark}</option>
        <option value="system">{labels.system}</option>
      </select>
    </label>
  );
}
