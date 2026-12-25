"use client";

import dynamic from "next/dynamic";
import { createContext, use, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { JobSearchLanguage } from "./jobSearchLanguage";
import { hasThaiMessages, jobSearchText, loadThaiMessages } from "./jobSearchMessages";

// Shows nothing. It makes the server name the translation file in the page, so the
// browser downloads it together with the other scripts instead of after them.
const ThaiMessagesFile = dynamic(() => import("./thaiMessages").then(() => () => null));

const LanguageContext = createContext<JobSearchLanguage>("en");

export function JobSearchLanguageProvider({ language, children }: { language: JobSearchLanguage; children: ReactNode }) {
  return (
    <LanguageContext.Provider value={language}>
      {language === "th" && <ThaiMessagesFile />}
      <WhenTranslated language={language}>{children}</WhenTranslated>
    </LanguageContext.Provider>
  );
}

/** Holds the page as the server sent it until the translations are here. */
function WhenTranslated({ language, children }: { language: JobSearchLanguage; children: ReactNode }) {
  if (language === "th" && !hasThaiMessages()) use(loadThaiMessages());
  return children;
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
