"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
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
