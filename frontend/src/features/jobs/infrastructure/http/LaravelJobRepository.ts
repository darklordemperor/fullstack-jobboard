import type { AxiosInstance } from "axios";
import type { JobRepository } from "@/features/jobs/application/ports/JobRepository";
import type { JobSearchFilters } from "@/features/jobs/application/use-cases/SearchJobs";
import type {
  JobListing,
  JobListingDetails,
  JobSearchResult,
} from "@/features/jobs/domain/entities/JobListing";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components, operations } from "@/infrastructure/http/generated/openapi";

type JobListingDto = components["schemas"]["JobListing"];
type JobListingSummaryDto = components["schemas"]["JobListingSummary"];
type JobListingEnvelope = components["schemas"]["JobListingEnvelope"];
type JobSearchEnvelope = components["schemas"]["PublicJobListingCollectionEnvelope"];
type SavedJobListingsEnvelope = components["schemas"]["SavedJobListingsEnvelope"];
type JobSearchQuery = NonNullable<operations["searchJobListings"]["parameters"]["query"]>;

export function toPublishedJobListing(listing: JobListingSummaryDto): JobListing {
  if (listing.publishedAt === null) {
    throw new Error("Published job listing response is missing publishedAt.");
  }

  return {
    id: listing.id,
    title: listing.title,
    employerName: listing.employerName,
    ...(listing.companyLogoUrl ? { companyLogoUrl: listing.companyLogoUrl } : {}),
    location: listing.location,
    employmentType: listing.employmentType,
    ...(listing.workMode && { workMode: listing.workMode }),
    category: listing.category,
    salary: { ...listing.salary },
    ...(listing.applicationDeadline && { applicationDeadline: listing.applicationDeadline }),
    publishedAt: listing.publishedAt,
  };
}

export class LaravelJobRepository implements JobRepository {
  constructor(private readonly client: AxiosInstance = apiClient) {}

  async search(filters: JobSearchFilters): Promise<JobSearchResult> {
    const params: JobSearchQuery = {
      keyword: filters.keyword,
      location: filters.location,
      employmentTypes: filters.employmentTypes,
      ...(filters.workMode && { workMode: filters.workMode }),
      salaryCap: filters.salaryCap,
      ...(filters.salaryFloor !== undefined && { salaryFloor: filters.salaryFloor }),
      category: filters.category,
      savedOnly: filters.savedOnly,
      sort: filters.sort,
      ...(filters.postedWithinDays ? { postedWithinDays: filters.postedWithinDays } : {}),
      ...(filters.closingWithinDays ? { closingWithinDays: filters.closingWithinDays } : {}),
      page: filters.page,
      perPage: filters.perPage,
    };
    const response = await this.client.get<JobSearchEnvelope>(
      "/api/v1/job-listings",
      { params },
    );

    return {
      items: response.data.data.items.map(toPublishedJobListing),
      pagination: { ...response.data.data.pagination },
      ...(response.data.data.correctedKeyword && { correctedKeyword: response.data.data.correctedKeyword }),
      facets: {
        locations: [...response.data.data.facets.locations],
        employmentTypes: [...response.data.data.facets.employmentTypes],
        categories: [...response.data.data.facets.categories],
      },
    };
  }

  async getPublishedById(id: number): Promise<JobListingDetails> {
    const response = await this.client.get<JobListingEnvelope>(
      `/api/v1/job-listings/${id}`,
    );

    return this.toDetails(response.data.data);
  }

  async listSimilar(id: number): Promise<JobListing[]> {
    const response = await this.client.get<components["schemas"]["SimilarJobsEnvelope"]>(`/api/v1/job-listings/${id}/similar`);
    return response.data.data.items.map(toPublishedJobListing);
  }

  async listSavedJobIds(): Promise<number[]> {
    const response = await this.client.get<SavedJobListingsEnvelope>(
      "/api/v1/jobseeker/saved-jobs",
    );

    return [...response.data.data.jobListingIds];
  }

  async saveJob(jobListingId: number): Promise<number[]> {
    await this.client.get("/sanctum/csrf-cookie");
    const response = await this.client.post<SavedJobListingsEnvelope>(
      `/api/v1/jobseeker/saved-jobs/${jobListingId}`,
    );

    return [...response.data.data.jobListingIds];
  }

  async removeSavedJob(jobListingId: number): Promise<number[]> {
    await this.client.get("/sanctum/csrf-cookie");
    const response = await this.client.delete<SavedJobListingsEnvelope>(
      `/api/v1/jobseeker/saved-jobs/${jobListingId}`,
    );

    return [...response.data.data.jobListingIds];
  }

  private toDetails(listing: JobListingDto): JobListingDetails {
    if (listing.status !== "published" || listing.publishedAt === null) {
      throw new Error("Public job detail response must contain a published listing.");
    }

    return {
      id: listing.id,
      title: listing.title,
      employerName: listing.employerName,
      description: listing.description,
      ...(listing.company ? { company: listing.company } : {}),
      ...(listing.screeningVersion && listing.screeningQuestions ? {
        screeningQuestions: listing.screeningQuestions,
        screeningVersion: listing.screeningVersion,
      } : {}),
      ...(listing.applicationDeadline ? { applicationDeadline: listing.applicationDeadline } : {}),
      location: listing.location,
      employmentType: listing.employmentType,
      ...(listing.workMode && { workMode: listing.workMode }),
      category: listing.category,
      salary: { ...listing.salary },
      status: listing.status,
      publishedAt: listing.publishedAt,
      createdAt: listing.createdAt,
      updatedAt: listing.updatedAt,
    };
  }
}
