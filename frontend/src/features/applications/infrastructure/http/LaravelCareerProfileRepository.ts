import type { CareerProfile } from "@/features/applications/domain/entities/CareerProfile";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

const endpoint = "/api/v1/jobseeker/career-profile";
type Envelope = components["schemas"]["CareerProfileEnvelope"];

export class LaravelCareerProfileRepository {
  async get(signal: AbortSignal): Promise<CareerProfile | null> {
    const response = await apiClient.get<Envelope>(endpoint, { signal });
    return response.data.data;
  }

  async save(profile: CareerProfile): Promise<CareerProfile> {
    await apiClient.get("/sanctum/csrf-cookie");
    const response = await apiClient.put<Envelope>(endpoint, profile);
    if (response.data.data === null) throw new Error("The saved profile was missing.");
    return response.data.data;
  }
}
