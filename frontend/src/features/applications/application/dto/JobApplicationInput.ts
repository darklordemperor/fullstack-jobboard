import type { JobApplicationStatus } from "@/features/applications/domain/entities/JobApplication";
import type { CareerProfile } from "@/features/applications/domain/entities/CareerProfile";

export type JobOfferDecision = "accept" | "decline";

export interface SubmitJobApplicationInput {
  coverLetter: string;
  source?: string;
  resume?: ResumeUploadInput;
  draftResumeRevision?: string;
  savedResumeId?: number;
  careerProfile?: CareerProfile;
  screeningVersion?: string;
  screeningAnswers?: (string | null)[];
}

export interface ResumeUploadInput {
  fileName: string;
  mimeType: string;
  size: number;
  bytes: ArrayBuffer;
}

export interface SaveJobApplicationDraftInput {
  coverLetter: string;
  expectedRevision?: string;
  resume?: ResumeUploadInput;
  removeResume?: boolean;
  savedResumeId?: number;
  careerProfile?: CareerProfile;
  screeningVersion?: string;
  screeningAnswers?: (string | null)[];
}

export interface JobApplicationFilters {
  assignedToMe?: boolean;
  status?: JobApplicationStatus;
  search?: string;
  jobListingId?: number;
  page: number;
  perPage: number;
}
