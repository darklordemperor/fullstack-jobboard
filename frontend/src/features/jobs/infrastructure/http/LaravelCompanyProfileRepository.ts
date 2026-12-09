import axios, { type AxiosInstance } from "axios";
import type { CompanyProfile, CompanyProfilePage } from "@/features/jobs/domain/entities/CompanyProfile";
import { toPublishedJobListing } from "./LaravelJobRepository";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Schemas = components["schemas"];
const employerPath = "/api/v1/employer/company-profile";

export class LaravelCompanyProfileRepository {
  constructor(private readonly client: AxiosInstance = apiClient) {}

  async getPublic(id: number, page: number): Promise<CompanyProfilePage | null> {
    try {
      const response = await this.client.get<Schemas["PublicCompanyProfileEnvelope"]>(`/api/v1/companies/${id}`, { params: { page } });
      const { profile, jobs, pagination } = response.data.data;
      return { profile, jobs: jobs.map(toPublishedJobListing), pagination };
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) return null;
      throw error;
    }
  }

  async getOwned(signal: AbortSignal): Promise<CompanyProfile | null> {
    const response = await this.client.get<Schemas["EmployerCompanyProfileEnvelope"]>(employerPath, { signal });
    return response.data.data;
  }

  async save(form: FormData): Promise<CompanyProfile> {
    await this.client.get("/sanctum/csrf-cookie");
    const response = await this.client.post<Schemas["EmployerCompanyProfileEnvelope"]>(employerPath, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    if (response.data.data === null) throw new Error("The saved company profile was missing.");
    return response.data.data;
  }
}
