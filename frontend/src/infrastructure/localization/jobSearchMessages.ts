import { thaiMessages as bundledMessages } from "#thai-messages";
import type { JobSearchLanguage } from "./jobSearchLanguage";
import type { ThaiMessages } from "./thaiMessages";

// The server always has the translations. Browsers get an empty file here, chosen by
// "imports" in package.json, and download the translations only for Thai pages.
let thaiMessages: ThaiMessages | undefined = bundledMessages;
let loading: Promise<void> | undefined;

export function hasThaiMessages(): boolean {
  return thaiMessages !== undefined;
}

/** Pages stay in English when the download fails, and the next page tries again. */
export function loadThaiMessages(): Promise<void> {
  loading ??= import("./thaiMessages").then(
    (module) => { thaiMessages = module.thaiMessages; },
    () => undefined,
  );
  return loading;
}

export function jobSearchText(language: JobSearchLanguage, text: string, fallback?: keyof ThaiMessages): string {
  if (language === "en" || thaiMessages === undefined) return text;
  if (Object.hasOwn(thaiMessages, text)) return thaiMessages[text as keyof ThaiMessages];
  return fallback ? thaiMessages[fallback] : text;
}

export function jobResultCount(language: JobSearchLanguage, count: number, saved = false): string {
  const formatted = new Intl.NumberFormat(language).format(count);
  if (language === "th") return saved ? `บันทึกไว้ ${formatted} ตำแหน่ง` : `พบ ${formatted} ตำแหน่ง`;
  const noun = count === 1 ? "job" : "jobs";
  return `${formatted} ${saved ? "saved" : "matching"} ${noun}`;
}

export function correctedKeywordNote(language: JobSearchLanguage, typed: string, corrected: string): string {
  return language === "th"
    ? `ไม่พบงานสำหรับ “${typed}” จึงแสดงผลของ “${corrected}”`
    : `No jobs match “${typed}”. Showing results for “${corrected}”.`;
}

export function jobPageNumber(language: JobSearchLanguage, page: number, lastPage: number): string {
  return language === "th" ? `หน้า ${page} จาก ${lastPage}` : `Page ${page} of ${lastPage}`;
}
