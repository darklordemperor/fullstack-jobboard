import type { ScreeningQuestion } from "../../../jobs/domain/entities/ScreeningQuestion";

export type EmployerJobStatus = "draft" | "published" | "closed";
export type EmployerEmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "internship"
  | "temporary"
  | "remote";

export interface EmployerJobListingSummary {
  id: number;
  title: string;
  location: string;
  employmentType: EmployerEmploymentType;
  workMode?: "onsite" | "hybrid" | "remote" | null;
  category: string;
  salary: {
    minimum: number;
    maximum: number;
    currency: string;
  };
  status: EmployerJobStatus;
  applicationsCount: number;
  shortlistedCount: number;
  hiringTarget: number | null;
  hiredCount: number;
  moderationHidden: boolean;
  /** Set when the employer should say whether a job without a closing date is still open. */
  openCheck: "waiting" | "unanswered" | null;
  publishedAt: string | null;
  updatedAt: string;
}

export interface EmployerJobListingDetails
  extends Omit<
    EmployerJobListingSummary,
    "applicationsCount" | "shortlistedCount" | "openCheck"
  > {
  employerId: number;
  employerName: string;
  description: string;
  applicationDeadline?: string | null;
  screeningQuestions?: ScreeningQuestion[];
  createdAt: string;
  applicationsCount?: number;
  shortlistedCount?: number;
  moderation?: {
    status: "hidden" | "pending" | "approved" | "changes_requested";
    feedback: string | null;
    submittedAt: string | null;
    reviewedAt: string | null;
  };
}

export interface EmployerJobListingCounts {
  total: number;
  draft: number;
  published: number;
  closed: number;
}

export interface EmployerJobListingPage {
  items: EmployerJobListingSummary[];
  pagination: {
    currentPage: number;
    perPage: number;
    lastPage: number;
    total: number;
  };
  counts: EmployerJobListingCounts;
}
