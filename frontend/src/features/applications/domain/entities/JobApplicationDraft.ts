import type { CareerProfile } from "./CareerProfile";

export interface JobApplicationDraft {
  coverLetter: string;
  careerProfile?: CareerProfile;
  screeningVersion?: string;
  screeningAnswers?: (string | null)[];
  revision: string;
  resume: {
    originalName: string;
    size: number;
  } | null;
  updatedAt: string;
}
