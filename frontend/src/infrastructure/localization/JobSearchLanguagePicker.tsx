"use client";

import { ThemePicker } from "./ThemePicker";
import { useFormStatus } from "react-dom";
import { useState } from "react";
import type { JobSearchLanguage } from "./jobSearchLanguage";
import { setJobSearchLanguage } from "./setJobSearchLanguage";
import { jobSearchText } from "./jobSearchMessages";
import { apiClient } from "@/infrastructure/http/apiClient";

function LanguageToggle({ language }: { language: JobSearchLanguage }) {
  const { pending } = useFormStatus();
  const english = language === "en";
  return (
    <button
      type="submit"
      name="language"
      value={english ? "th" : "en"}
      disabled={pending}
      aria-label={english ? "Switch to Thai" : "เปลี่ยนเป็นภาษาอังกฤษ"}
      className="inline-flex min-h-10 min-w-14 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-sm font-bold text-slate-900 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-60"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <circle cx="12" cy="12" r="10" /><ellipse cx="12" cy="12" rx="4" ry="10" /><path d="M2 12h20" />
      </svg>
      {language.toUpperCase()}
    </button>
  );
}

export function JobSearchLanguagePicker({ language, account = false }: { language: JobSearchLanguage; account?: boolean }) {
  const [error, setError] = useState(false);

  async function save(formData: FormData) {
    setError(false);
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.patch("/api/v1/auth/language", { locale: formData.get("language") });
      await setJobSearchLanguage(formData);
    } catch {
      setError(true);
    }
  }

  return (
    <div className="inline-flex items-center gap-2">
      <ThemePicker />
      <form action={account ? save : setJobSearchLanguage} className="inline-flex flex-col">
        <LanguageToggle language={language} />
        {error && <p role="alert" className="max-w-44 px-2 py-1 text-xs text-rose-800">{jobSearchText(language, "Language could not be saved.")}</p>}
      </form>
    </div>
  );
}
