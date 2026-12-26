import type { CareerProfile } from "@/features/applications/domain/entities/CareerProfile";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

export class LaravelCareerProfileRepository {
  async get(signal: AbortSignal): Promise<CareerProfile | null> {
    const response = await apiClient.get<components["schemas"]["CareerProfileEnvelope"]>("/api/v1/jobseeker/career-profile", { signal });
    return response.data.data;
  }
}
