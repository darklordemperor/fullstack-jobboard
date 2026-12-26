import { sectionNames } from "@/features/applications/domain/entities/CareerProfile";
import axios from "axios";
import type {
  JobApplicationFilters,
  JobOfferDecision,
  ResumeUploadInput,
  SaveJobApplicationDraftInput,
  SubmitJobApplicationInput,
} from "@/features/applications/application/dto/JobApplicationInput";
import { JobApplicationRequestError } from "@/features/applications/application/errors/JobApplicationRequestError";
import type { JobApplicationRepository } from "@/features/applications/application/ports/JobApplicationRepository";
import type { SavedResumeRepository } from "@/features/applications/application/ports/SavedResumeRepository";
import type {
  EmployerManagedJobApplicationStatus,
  JobApplication,
  JobApplicationPage,
  JobApplicationDetail,
  JobOfferHistoryPage,
} from "@/features/applications/domain/entities/JobApplication";
import type { JobApplicationDraft } from "@/features/applications/domain/entities/JobApplicationDraft";
import type { HiringReportDates, JobHiringFunnel, WorkspaceHiringFunnel } from "@/features/applications/domain/entities/JobHiringFunnel";
import type { SavedResume } from "@/features/applications/domain/entities/SavedResume";
import { apiClient } from "@/infrastructure/http/apiClient";
import { parseWorkspace, workspaceSnapshot } from "@/infrastructure/http/recruitingWorkspace";
import type { components, operations } from "@/infrastructure/http/generated/openapi";

type LaravelErrorResponse = components["schemas"]["ErrorEnvelope"];
type JobApplicationDto = components["schemas"]["JobApplication"];
type JobApplicationEnvelope = components["schemas"]["JobApplicationEnvelope"];
type JobApplicationPageEnvelope = components["schemas"]["JobApplicationCollectionEnvelope"];
type JobApplicationWriteRequest = components["schemas"]["JobApplicationWriteRequest"];
type JobApplicationDraftEnvelope = components["schemas"]["JobApplicationDraftEnvelope"];
type JobApplicationStatusRequest = components["schemas"]["JobApplicationStatusRequest"];
type JobApplicationQuery = NonNullable<
  operations["listJobseekerApplications"]["parameters"]["query"]
>;
type EmployerJobApplicationQuery = NonNullable<
  operations["listEmployerJobApplications"]["parameters"]["query"]
>;

function appendResume(payload: FormData, resume: ResumeUploadInput | undefined) {
  if (resume) {
    payload.append("resume", new Blob([resume.bytes], { type: resume.mimeType }), resume.fileName);
  }
}

function appendCareerProfile(payload: FormData, profile: SubmitJobApplicationInput["careerProfile"]) {
  if (!profile) return;
  profile.skills.forEach((skill) => payload.append("careerProfile[skills][]", skill));
  if (profile.experience) payload.append("careerProfile[experience]", profile.experience);
  if (profile.portfolioUrl) payload.append("careerProfile[portfolioUrl]", profile.portfolioUrl);
  sectionNames(profile).forEach((section) => payload.append("careerProfile[sections][]", section));
}

function appendScreening(payload: FormData, input: Pick<SubmitJobApplicationInput, "screeningVersion" | "screeningAnswers">) {
  if (!input.screeningVersion) return;
  payload.append("screeningVersion", input.screeningVersion);
  input.screeningAnswers?.forEach((answer, index) => payload.append(`screeningAnswers[${index}]`, answer ?? ""));
}

export class LaravelJobApplicationRepository implements JobApplicationRepository, SavedResumeRepository {
  async workspaceHiringFunnel(dates: HiringReportDates): Promise<WorkspaceHiringFunnel> {
    return this.execute(async () => {
      const { data } = await apiClient.get<components["schemas"]["WorkspaceHiringFunnelEnvelope"]>(
        "/api/v1/employer/job-listings/hiring-report",
        { params: dates },
      );
      return data.data;
    });
  }

  async hiringFunnel(listingId: number, dates: HiringReportDates): Promise<JobHiringFunnel> {
    return this.execute(async () => {
      const { data } = await apiClient.get<components["schemas"]["JobHiringFunnelEnvelope"]>(
        `/api/v1/employer/job-listings/${listingId}/hiring-report`,
        { params: dates },
      );
      return data.data;
    });
  }

  async getDetail(applicationId: number, page: number, group?: string): Promise<JobApplicationDetail> {
    return this.execute(async () => {
      const { data: { data } } = await apiClient.get<components["schemas"]["JobApplicationDetailEnvelope"]>(
        `/api/v1/job-applications/${applicationId}`,
        { params: group ? {page,group} : {page} },
      );

      return {
        application: this.toEntity(data.application),
        nextAction: { ...data.nextAction },
        timeline: { items: data.timeline.items.map((event) => ({ ...event })), pagination: { ...data.timeline.pagination } },
      };
    });
  }

  async submit(jobListingId: number, input: SubmitJobApplicationInput): Promise<JobApplication> {
    return this.mutate(async () => {
      const payload = new FormData();
      const request: Pick<JobApplicationWriteRequest, "coverLetter"> = {
        coverLetter: input.coverLetter,
      };
      payload.append("coverLetter", request.coverLetter);
      if (input.source) payload.append("source", input.source);
      appendResume(payload, input.resume);
      appendCareerProfile(payload, input.careerProfile);
      appendScreening(payload, input);
      if (input.draftResumeRevision) payload.append("draftResumeRevision", input.draftResumeRevision);
      if (input.savedResumeId) payload.append("savedResumeId", String(input.savedResumeId));
      const response = await apiClient.post<JobApplicationEnvelope>(
        `/api/v1/job-listings/${jobListingId}/applications`,
        payload,
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      return this.toEntity(response.data.data);
    });
  }

  async getDraft(jobListingId: number): Promise<JobApplicationDraft | null> {
    return this.execute(async () => {
      const response = await apiClient.get<JobApplicationDraftEnvelope>(`/api/v1/job-listings/${jobListingId}/application-draft`);
      return response.data.data;
    });
  }

  async saveDraft(jobListingId: number, input: SaveJobApplicationDraftInput): Promise<JobApplicationDraft> {
    return this.mutate(async () => {
      const payload = new FormData();
      payload.append("coverLetter", input.coverLetter);
      if (input.expectedRevision) payload.append("expectedRevision", input.expectedRevision);
      appendResume(payload, input.resume);
      appendCareerProfile(payload, input.careerProfile);
      appendScreening(payload, input);
      if (input.removeResume) payload.append("removeResume", "1");
      if (input.savedResumeId) payload.append("savedResumeId", String(input.savedResumeId));
      const response = await apiClient.post<JobApplicationDraftEnvelope>(
        `/api/v1/job-listings/${jobListingId}/application-draft`,
        payload,
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      if (!response.data.data) throw new Error("The draft could not be saved.");
      return response.data.data;
    });
  }

  async discardDraft(jobListingId: number, expectedRevision?: string): Promise<void> {
    return this.mutate(async () => {
      await apiClient.delete(`/api/v1/job-listings/${jobListingId}/application-draft`, {
        params: { expectedRevision },
      });
    });
  }

  async listSavedResumes(): Promise<SavedResume[]> {
    return this.execute(async () => {
      const response = await apiClient.get<components["schemas"]["SavedResumeCollectionEnvelope"]>("/api/v1/jobseeker/resumes");
      return response.data.data.items;
    });
  }

  async uploadSavedResume(file: ResumeUploadInput): Promise<SavedResume> {
    return this.mutate(async () => {
      const payload = new FormData();
      appendResume(payload, file);
      const response = await apiClient.post<components["schemas"]["SavedResumeEnvelope"]>(
        "/api/v1/jobseeker/resumes",
        payload,
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      return response.data.data;
    });
  }

  async deleteSavedResume(id: number): Promise<void> {
    return this.mutate(async () => {
      await apiClient.delete(`/api/v1/jobseeker/resumes/${id}`);
    });
  }

  savedResumeDownloadUrl(id: number): string {
    return `/api/v1/jobseeker/resumes/${id}/download`;
  }

  async listForApplicant(filters: JobApplicationFilters): Promise<JobApplicationPage> {
    return this.execute(async () => {
      const params: JobApplicationQuery = filters;
      const response = await apiClient.get<JobApplicationPageEnvelope>(
        "/api/v1/jobseeker/applications",
        { params },
      );
      return this.toPage(response.data.data);
    });
  }

  async listForEmployerJob(
    jobListingId: number,
    filters: JobApplicationFilters,
  ): Promise<JobApplicationPage> {
    return this.execute(async () => {
      const params: EmployerJobApplicationQuery = {
        ...(filters.assignedToMe ? { assignedToMe: 1 } as const : {}),
        status: filters.status,
        search: filters.search,
        page: filters.page,
        perPage: filters.perPage,
      };
      const response = await apiClient.get<JobApplicationPageEnvelope>(
        `/api/v1/employer/job-listings/${jobListingId}/applications`,
        { params },
      );
      return this.toPage(response.data.data);
    });
  }

  async listAssignees(): Promise<components["schemas"]["CompactPerson"][]> {
    const response = await apiClient.get<components["schemas"]["ApplicationAssigneesEnvelope"]>("/api/v1/employer/applications/assignees");
    return response.data.data.items;
  }

  async assignRecruiter(applicationId: number, recruiterId: number | null): Promise<void> {
    await this.mutate(() => apiClient.put(`/api/v1/employer/applications/${applicationId}/assignment`, { recruiterId }));
  }

  async updateStatus(
    applicationId: number,
    status: EmployerManagedJobApplicationStatus,
  ): Promise<JobApplication> {
    return this.mutate(async () => {
      const payload: JobApplicationStatusRequest = { status };
      const response = await apiClient.patch<JobApplicationEnvelope>(
        `/api/v1/employer/applications/${applicationId}/status`,
        payload,
      );
      return this.toEntity(response.data.data);
    });
  }

  async withdraw(applicationId: number): Promise<JobApplication> {
    return this.mutate(async () => {
      const response = await apiClient.patch<JobApplicationEnvelope>(
        `/api/v1/jobseeker/applications/${applicationId}/withdraw`,
      );
      return this.toEntity(response.data.data);
    });
  }

  async sendOffer(applicationId: number, terms: string, expiresAt?: string): Promise<JobApplication> {
    return this.mutate(async () => {
      const payload: components["schemas"]["SendJobOfferRequest"] = expiresAt ? { terms, expiresAt } : { terms };
      const response = await apiClient.post<JobApplicationEnvelope>(
        `/api/v1/employer/applications/${applicationId}/offers`,
        payload,
      );
      return this.toEntity(response.data.data);
    });
  }

  async revokeOffer(applicationId: number, offerId: string): Promise<JobApplication> {
    return this.mutate(async () => {
      const response = await apiClient.patch<JobApplicationEnvelope>(`/api/v1/employer/applications/${applicationId}/offers/${offerId}/revoke`);
      return this.toEntity(response.data.data);
    });
  }

  async listOffers(applicationId: number, page: number): Promise<JobOfferHistoryPage> {
    return this.execute(async () => {
      const response = await apiClient.get<components["schemas"]["JobOfferHistoryEnvelope"]>(
        `/api/v1/job-applications/${applicationId}/offers`,
        { params: { page } },
      );
      const { items, pagination } = response.data.data;
      return { items: items.map((offer) => ({ ...offer })), pagination: { ...pagination } };
    });
  }

  async respondToOffer(applicationId: number, offerId: string, decision: JobOfferDecision): Promise<JobApplication> {
    return this.mutate(async () => {
      const payload: components["schemas"]["RespondToJobOfferRequest"] = { decision };
      const response = await apiClient.patch<JobApplicationEnvelope>(
        `/api/v1/jobseeker/applications/${applicationId}/offers/${offerId}`,
        payload,
      );
      return this.toEntity(response.data.data);
    });
  }

  resumeDownloadUrl(applicationId: number): string {
    const workspace = parseWorkspace(workspaceSnapshot());
    const path = `/api/v1/job-applications/${applicationId}/resume`;
    return workspace ? `${path}?workspace=${workspace.ownerId}` : path;
  }

  private async mutate<T>(operation: () => Promise<T>): Promise<T> {
    return this.execute(async () => {
      await apiClient.get("/sanctum/csrf-cookie");
      return operation();
    });
  }

  private toEntity(application: JobApplicationDto): JobApplication {
    return {
      id: application.id,
      jobListing: { ...application.jobListing },
      applicant: { ...application.applicant },
      coverLetter: application.coverLetter,
      ...(application.careerProfile ? { careerProfile: application.careerProfile } : {}),
      ...(application.screeningResponses ? { screeningResponses: application.screeningResponses } : {}),
      resume: { ...application.resume },
      status: application.status,
      ...(application.assignedRecruiterId !== undefined ? { assignedRecruiterId: application.assignedRecruiterId } : {}),
      offer: application.offer ? { ...application.offer } : null,
      hiringTargetReached: application.hiringTargetReached,
      statusChangedAt: application.statusChangedAt,
      withdrawnAt: application.withdrawnAt,
      appliedAt: application.appliedAt,
      updatedAt: application.updatedAt,
    };
  }

  private toPage(data: JobApplicationPageEnvelope["data"]): JobApplicationPage {
    return {
      items: data.items.map((item) => this.toEntity(item)),
      pagination: { ...data.pagination },
      counts: { ...data.counts },
    };
  }

  private async execute<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (axios.isAxiosError<LaravelErrorResponse>(error)) {
        throw new JobApplicationRequestError(
          error.response?.data.message ?? error.message ?? "Job application request failed.",
          error.response?.status,
          error.response?.data.errors ?? {},
        );
      }
      throw error;
    }
  }
}
