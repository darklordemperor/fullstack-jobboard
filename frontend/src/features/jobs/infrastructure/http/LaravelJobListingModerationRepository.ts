import axios from "axios";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components, operations } from "@/infrastructure/http/generated/openapi";

type Schemas = components["schemas"];
export type JobListingReportInput = Schemas["JobListingReportRequest"];
export type JobListingReviewInput = Schemas["JobListingReviewRequest"];
export type JobListingReportPage = Schemas["JobListingReportPageEnvelope"]["data"];
export type JobListingReportDetail = Schemas["JobListingReportDetail"];
export type JobListingReportFilter = NonNullable<
  NonNullable<operations["listJobListingReports"]["parameters"]["query"]>["status"]
>;

export class JobListingModerationRequestError extends Error {
  constructor(message: string, public readonly status: number | undefined) {
    super(message);
    this.name = "JobListingModerationRequestError";
  }
}

async function request<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (axios.isAxiosError<Schemas["ErrorEnvelope"]>(error)) {
      throw new JobListingModerationRequestError(
        error.response?.data.message ?? "The request could not be completed. Please try again.",
        error.response?.status,
      );
    }
    throw error;
  }
}

export const jobListingModeration = {
  submit(listingId: number, input: JobListingReportInput): Promise<void> {
    return request(async () => {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.post(`/api/v1/job-listings/${listingId}/reports`, input);
    });
  },

  list(status: JobListingReportFilter, page: number): Promise<JobListingReportPage> {
    return request(async () => {
      const response = await apiClient.get<Schemas["JobListingReportPageEnvelope"]>(
        "/api/v1/admin/job-listing-reports",
        { params: { status, page } },
      );
      return response.data.data;
    });
  },

  get(reportId: number, historyPage: number): Promise<JobListingReportDetail> {
    return request(async () => {
      const response = await apiClient.get<Schemas["JobListingReportDetailEnvelope"]>(
        `/api/v1/admin/job-listing-reports/${reportId}`,
        { params: { historyPage } },
      );
      return response.data.data;
    });
  },

  review(reportId: number, input: JobListingReviewInput): Promise<void> {
    return request(async () => {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.post(`/api/v1/admin/job-listing-reports/${reportId}/decisions`, input);
    });
  },
};
