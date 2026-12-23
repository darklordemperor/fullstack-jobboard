import type { RecruiterNotePage } from "@/features/applications/domain/entities/RecruiterNote";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

function endpoint(applicationId: number) {
  return `/api/v1/employer/applications/${applicationId}/notes`;
}

export class LaravelRecruiterNoteRepository {
  async list(applicationId: number, page: number, signal: AbortSignal): Promise<RecruiterNotePage> {
    const response = await apiClient.get<components["schemas"]["RecruiterNotePageEnvelope"]>(endpoint(applicationId), {
      params: { page },
      signal,
    });
    return response.data.data;
  }

  async add(applicationId: number, note: { clientKey: string; body: string }): Promise<void> {
    await apiClient.get("/sanctum/csrf-cookie");
    await apiClient.post(endpoint(applicationId), note);
  }
}
