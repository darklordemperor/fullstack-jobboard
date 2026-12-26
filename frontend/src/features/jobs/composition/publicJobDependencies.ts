import "server-only";
import axios from "axios";
import { GetJobListing } from "@/features/jobs/application/use-cases/GetJobListing";
import { ListSimilarJobs } from "@/features/jobs/application/use-cases/ListSimilarJobs";
import { SearchJobs } from "@/features/jobs/application/use-cases/SearchJobs";
import { LaravelJobRepository } from "@/features/jobs/infrastructure/http/LaravelJobRepository";
import { LaravelCompanyProfileRepository } from "@/features/jobs/infrastructure/http/LaravelCompanyProfileRepository";
import { laravelApiUrl } from "@/infrastructure/http/laravelApiUrl";
import type { components } from "@/infrastructure/http/generated/openapi";

const client = axios.create({
  baseURL: laravelApiUrl(),
  timeout: 6000,
  headers: { Accept: "application/json" },
});
const repository = new LaravelJobRepository(client);
export const publicCompanyProfiles = new LaravelCompanyProfileRepository(client);

const getJobListing = new GetJobListing(repository);
export const listSimilarPublicJobs = new ListSimilarJobs(repository);
export const searchPublicJobs = new SearchJobs(repository);

export async function getPublicJobSitemapIds() {
  const { data } = await client.get<components["schemas"]["PublicJobSitemapIdsEnvelope"]>("/api/v1/job-listings/sitemap");
  return data.data;
}

export async function readSalaryInsights(category?: string) {
  try {
    return (await client.get<components["schemas"]["SalaryInsightsEnvelope"]>("/api/v1/salary-insights", { params: { category } })).data.data;
  } catch {
    return null;
  }
}

export async function getPublicJobListing(id: number) {
  try {
    return await getJobListing.execute(id);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}
