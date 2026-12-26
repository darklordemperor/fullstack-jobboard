import { thaiProvinces, type ThaiProvince } from "@/features/applications/domain/thaiProvinces";
import type { ResumeDesiredJob, ResumeEducation, ResumeExtra, ResumeLanguage, ResumeSkill } from "@/features/applications/domain/entities/OnlineResume";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";

export const skillLevels: Record<NonNullable<ResumeSkill["level"]>, string> = {
  learning: "Still learning", basic: "Basic", intermediate: "Intermediate", advanced: "Advanced", expert: "Expert",
};
export const languageLevels: Record<ResumeLanguage["speaking"], string> = {
  basic: "Basic", fair: "Fair", good: "Good", excellent: "Excellent",
};
export const languageSkills = { listening: "Listening", speaking: "Speaking", reading: "Reading", writing: "Writing" } as const;
export const degrees: Record<ResumeEducation["degree"], string> = {
  secondary: "Secondary school", vocational: "Vocational certificate", high_vocational: "Higher vocational certificate",
  bachelor: "Bachelor’s degree", master: "Master’s degree", doctorate: "Doctorate", other: "Other qualification",
};
export const availability: Record<NonNullable<ResumeDesiredJob["available"]>, string> = {
  now: "Right away", two_weeks: "2 weeks’ notice", one_month: "1 month’s notice", two_months: "2 months’ notice", later: "To be agreed",
};
export const extraTypes: Record<ResumeExtra["type"], { name: string; add: string }> = {
  certificate: { name: "Certificate", add: "Add a certificate" },
  activity: { name: "Activity", add: "Add an activity" },
  training: { name: "Training course", add: "Add a training course" },
  award: { name: "Award", add: "Add an award" },
};
/** Saved in English and translated when shown, so employers read them in their own language. */
export const careerGoals = [
  "Become a specialist in my field", "Lead a team", "Work with people from other countries", "Take on harder problems",
  "Keep learning new skills", "Have a stable income", "Balance work and life", "Start my own business",
];

export function provinceName(language: JobSearchLanguage, province: ThaiProvince): string {
  return language === "th" ? thaiProvinces[province] : province;
}

/** Thai pages also show the Buddhist year. */
export function yearName(language: JobSearchLanguage, year: number): string {
  return language === "th" ? `${year + 543} (${year})` : String(year);
}

/** Turns "2024-05" into "May 2024". */
export function monthName(language: JobSearchLanguage, month: string): string {
  const [year, number] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(Date.UTC(year, number - 1));
}

export function monthNames(language: JobSearchLanguage): string[] {
  const format = new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", { month: "long", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, month) => format.format(Date.UTC(2024, month)));
}
