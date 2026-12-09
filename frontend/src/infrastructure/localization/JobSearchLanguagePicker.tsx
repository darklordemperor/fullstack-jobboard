"use client";

import { useState } from "react";
import type { JobSearchLanguage } from "./jobSearchLanguage";
import { setJobSearchLanguage } from "./setJobSearchLanguage";
import { jobSearchText } from "./jobSearchMessages";
import { apiClient } from "@/infrastructure/http/apiClient";

const languages = [
  { code: "en", label: "English" },
  { code: "th", label: "ไทย" },
] as const;

export function JobSearchLanguagePicker({ language, account = false }: { language: JobSearchLanguage; account?: boolean }) {
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save(formData: FormData) {
    setSaving(true);
    setError(false);
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.patch("/api/v1/auth/language", { locale: formData.get("language") });
      await setJobSearchLanguage(formData);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form action={account ? save : setJobSearchLanguage} className="inline-flex flex-col rounded-lg border border-slate-200 bg-white p-0.5 text-sm font-semibold text-slate-700">
      <fieldset disabled={saving} aria-label={jobSearchText(language, "Language")} className="flex gap-0.5">
        {languages.map(({ code, label }) => (
          <button
            key={code}
            type="submit"
            name="language"
            value={code}
            lang={code}
            aria-pressed={language === code}
            className="min-h-10 rounded-md px-3 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 aria-pressed:bg-emerald-100 aria-pressed:text-emerald-950"
          >
            {label}
          </button>
        ))}
      </fieldset>
      {error && <p role="alert" className="max-w-44 px-2 py-1 text-xs text-rose-800">{jobSearchText(language, "Language could not be saved.")}</p>}
    </form>
  );
}
