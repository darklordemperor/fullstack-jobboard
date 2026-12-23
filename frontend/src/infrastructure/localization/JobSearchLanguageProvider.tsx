"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { JobSearchLanguage } from "./jobSearchLanguage";
import { jobSearchText } from "./jobSearchMessages";

const LanguageContext = createContext<JobSearchLanguage>("en");

export function JobSearchLanguageProvider({ language, children }: { language: JobSearchLanguage; children: ReactNode }) {
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

export function useJobSearchLanguage() {
  return useContext(LanguageContext);
}

export function useJobBoardText() {
  const language = useJobSearchLanguage();
  return useCallback((message: string) => jobSearchText(language, message), [language]);
}

export function useJobBoardDateFormat() {
  const language = useJobSearchLanguage();
  return useMemo(
    () => new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", { dateStyle: "medium" }),
    [language],
  );
}
