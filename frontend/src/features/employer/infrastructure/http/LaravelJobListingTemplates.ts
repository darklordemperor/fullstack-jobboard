import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type ListEnvelope = components["schemas"]["JobListingTemplateListEnvelope"];
type DraftEnvelope = components["schemas"]["JobListingTemplateDraftEnvelope"];
export type JobListingTemplate = ListEnvelope["data"]["items"][number];
const endpoint = "/api/v1/employer/job-listings";

export const jobListingTemplates = {
  async list(signal: AbortSignal) {
    const { data } = await apiClient.get<ListEnvelope>(`${endpoint}/templates`, { signal });
    return data.data.items;
  },
  async draft(id: number) {
    const { data } = await apiClient.get<DraftEnvelope>(`${endpoint}/templates/${id}`);
    return data.data;
  },
  async save(listing: number, name: string) {
    await apiClient.get("/sanctum/csrf-cookie");
    await apiClient.put(`${endpoint}/${listing}/template`, { name });
  },
  async rename(id: number, name: string) {
    await apiClient.get("/sanctum/csrf-cookie");
    await apiClient.patch(`${endpoint}/templates/${id}`, { name });
  },
  async remove(id: number) {
    await apiClient.get("/sanctum/csrf-cookie");
    await apiClient.delete(`${endpoint}/templates/${id}`);
  },
};
