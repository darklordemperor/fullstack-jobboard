import type {
  JobApplicationFilters,
  JobOfferDecision,
  SaveJobApplicationDraftInput,
  SubmitJobApplicationInput,
} from "@/features/applications/application/dto/JobApplicationInput";
import type {
  EmployerManagedJobApplicationStatus,
  JobApplication,
  JobApplicationPage,
  JobApplicationDetail,
  JobOfferHistoryPage,
} from "@/features/applications/domain/entities/JobApplication";
import type { JobApplicationDraft } from "@/features/applications/domain/entities/JobApplicationDraft";
import type { HiringReportDates, JobHiringFunnel } from "@/features/applications/domain/entities/JobHiringFunnel";

export interface JobApplicationRepository {
  getDetail(applicationId: number, page: number, group?: string): Promise<JobApplicationDetail>;
  hiringFunnel(listingId: number, dates: HiringReportDates): Promise<JobHiringFunnel>;
  submit(jobListingId: number, input: SubmitJobApplicationInput): Promise<JobApplication>;
  getDraft(jobListingId: number): Promise<JobApplicationDraft | null>;
  saveDraft(jobListingId: number, input: SaveJobApplicationDraftInput): Promise<JobApplicationDraft>;
  discardDraft(jobListingId: number, expectedRevision?: string): Promise<void>;
  listForEmployerJob(
    jobListingId: number,
    filters: JobApplicationFilters,
  ): Promise<JobApplicationPage>;
  listForApplicant(filters: JobApplicationFilters): Promise<JobApplicationPage>;
  updateStatus(
    applicationId: number,
    status: EmployerManagedJobApplicationStatus,
  ): Promise<JobApplication>;
  withdraw(applicationId: number): Promise<JobApplication>;
  sendOffer(applicationId: number, terms: string, expiresAt?: string): Promise<JobApplication>;
  respondToOffer(applicationId: number, offerId: string, decision: JobOfferDecision): Promise<JobApplication>;
  revokeOffer(applicationId: number, offerId: string): Promise<JobApplication>;
  listOffers(applicationId: number, page: number): Promise<JobOfferHistoryPage>;
  resumeDownloadUrl(applicationId: number): string;
}
