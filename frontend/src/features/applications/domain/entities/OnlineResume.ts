import type { EmploymentType } from "../../../jobs/domain/entities/JobListing";
import type { ThaiProvince } from "../thaiProvinces";

export interface ResumePersonal {
  nameTh: string | null;
  nameEn: string | null;
  phone: string | null;
  lineId: string | null;
  province: ThaiProvince | null;
  portfolioUrl: string | null;
}

export interface ResumeAbout { goals: string[]; text: string | null }

/** Months look like "2024-05". A job without an end is the current one. */
export interface ResumeJobFields {
  position: string;
  company: string;
  employmentType: EmploymentType | null;
  field: string | null;
  province: ThaiProvince | null;
  start: string;
  end: string | null;
  duties: string | null;
  achievements: string | null;
}

export interface ResumeEducationFields {
  degree: "secondary" | "vocational" | "high_vocational" | "bachelor" | "master" | "doctorate" | "other";
  school: string;
  faculty: string | null;
  major: string | null;
  grade: string | null;
  graduationYear: number | null;
  activities: string | null;
}

export interface ResumeExtraFields {
  type: "certificate" | "activity" | "training" | "award";
  name: string;
  organization: string | null;
  role: string | null;
  start: string | null;
  end: string | null;
  details: string | null;
}

export type ResumeJob = { id: string } & ResumeJobFields;
export type ResumeEducation = { id: string } & ResumeEducationFields;
export type ResumeExtra = { id: string } & ResumeExtraFields;
export interface ResumeSkill { name: string; level: "learning" | "basic" | "intermediate" | "advanced" | "expert" | null }
type LanguageLevel = "basic" | "fair" | "good" | "excellent";
export interface ResumeLanguage { name: string; listening: LanguageLevel; speaking: LanguageLevel; reading: LanguageLevel; writing: LanguageLevel }
export interface ResumeTest { name: string; score: string }

export interface ResumeDesiredJob {
  category: string | null;
  locations: ThaiProvince[];
  /** Missing on People, which never shows the expected salary. */
  salaryMinimum?: number | null;
  salaryMaximum?: number | null;
  employmentTypes: EmploymentType[];
  available: "now" | "two_weeks" | "one_month" | "two_months" | "later" | null;
}

interface ResumeLists {
  work: ResumeJob[];
  education: ResumeEducation[];
  skills: ResumeSkill[];
  languages: ResumeLanguage[];
  tests: ResumeTest[];
  extras: ResumeExtra[];
}

export interface OnlineResume extends ResumeLists {
  personal: ResumePersonal;
  about: ResumeAbout;
  desiredJob: ResumeDesiredJob | null;
  photoUrl: string | null;
}

/** The parts that somebody else may see. Empty ones are missing. */
export interface ResumeSections extends Partial<ResumeLists> {
  personal?: { nameTh?: string; nameEn?: string; province?: ThaiProvince };
  about?: { goals?: string[]; text?: string };
  contact?: { phone?: string; lineId?: string };
  desiredJob?: ResumeDesiredJob;
}
