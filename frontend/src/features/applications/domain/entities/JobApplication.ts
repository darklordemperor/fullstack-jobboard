import type { CareerProfile } from "./CareerProfile";
import type { ScreeningResponse } from "../../../jobs/domain/entities/ScreeningQuestion";

export type JobApplicationStatus =
  | "submitted"
  | "reviewing"
  | "shortlisted"
  | "rejected"
  | "hired"
  | "withdrawn";

export type EmployerManagedJobApplicationStatus = Exclude<
  JobApplicationStatus,
  "withdrawn" | "hired"
>;

export interface JobOffer {
  id: string;
  terms: string;
  status: "pending" | "accepted" | "declined" | "cancelled" | "revoked" | "expired";
  sentAt: string;
  resolvedAt: string | null;
  expiresAt: string | null;
}

export interface JobOfferHistoryPage {
  items: JobOffer[];
  pagination: JobApplicationPage["pagination"];
}

export interface JobApplication {
  id: number;
  assignedRecruiterId?: number | null;
  jobListing: {
    id: number;
    title: string;
  };
  applicant: {
    id: number;
    name: string;
    email: string;
  };
  coverLetter: string;
  careerProfile?: CareerProfile;
  screeningResponses?: ScreeningResponse[];
  resume: {
    available: boolean;
    scanStatus?: "legacy" | "pending" | "clean" | "rejected" | "unavailable";
    originalName: string | null;
    size: number | null;
  };
  status: JobApplicationStatus;
  offer: JobOffer | null;
  hiringTargetReached: boolean;
  statusChangedAt: string;
  withdrawnAt: string | null;
  appliedAt: string;
  updatedAt: string;
}

export interface JobApplicationCounts {
  total: number;
  submitted: number;
  reviewing: number;
  shortlisted: number;
  rejected: number;
  hired: number;
  withdrawn: number;
}

export interface JobApplicationPage {
  items: JobApplication[];
  pagination: {
    currentPage: number;
    perPage: number;
    lastPage: number;
    total: number;
  };
  counts: JobApplicationCounts;
}

export interface JobApplicationTimelineEvent {
  key: string;
  type:
    | "message_posted" | "onboarding_completed"
    | `application_${JobApplicationStatus}`
    | `interview_${"scheduled" | "rescheduled" | "confirmed" | "cancelled" | "completed" | "declined" | "no_show" | "reschedule_requested" | "reschedule_accepted" | "reschedule_rejected"}`
    | `offer_${"extension_requested" | "extension_approved" | "extension_rejected" | "sent" | Exclude<JobOffer["status"], "pending">}`;
  occurredAt: string;
  relatedAt: string | null;
}

export interface JobApplicationDetail {
  application: JobApplication;
  nextAction: {
    type: "review_application" | "decide_next_step" | "confirm_interview" | "attend_interview" | "review_reschedule" | "record_interview_outcome" | "review_unconfirmed_interview" | "respond_to_offer" | "none";
    actor: "jobseeker" | "employer" | "both" | "none";
    relatedAt: string | null;
  };
  timeline: {
    items: JobApplicationTimelineEvent[];
    pagination: JobApplicationPage["pagination"];
  };
}
