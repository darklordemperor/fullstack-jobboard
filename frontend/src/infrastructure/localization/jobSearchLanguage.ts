export type JobSearchLanguage = "en" | "th";

export const jobSearchLanguageCookie = "jobboard-language";

export function readJobSearchLanguage(value: unknown): JobSearchLanguage {
  return value === "th" ? "th" : "en";
}

export function formatJobDate(value: string, language: JobSearchLanguage, dateOnly = false): string {
  return new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", {
    dateStyle: "medium",
    timeZone: dateOnly ? "UTC" : "Asia/Bangkok",
  }).format(new Date(value));
}

export function jobDateTimeFormatter(language: JobSearchLanguage): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
