import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Schemas = components["schemas"];

export const applicationMessages = {
  async inbox(page: number, unread: boolean) {
    const response = await apiClient.get<{ data: { items: { applicationId: number; jobTitle: string; participant: string; preview: string; unreadCount: number }[]; lastPage: number } }>("/api/v1/job-applications/inbox", { params: { page, unread: Number(unread) } });
    return response.data.data;
  },
  async list(applicationId: number, page: number) {
    const response = await apiClient.get<Schemas["ApplicationMessageHistoryEnvelope"]>(`/api/v1/job-applications/${applicationId}/messages`, { params: { page } });
    return response.data.data;
  },
  async send(applicationId: number, input: Schemas["ApplicationMessageInput"]) {
    await apiClient.get("/sanctum/csrf-cookie");
    const response = await apiClient.post<Schemas["ApplicationMessageEnvelope"]>(`/api/v1/job-applications/${applicationId}/messages`, input);
    return response.data.data;
  },
  async markRead(applicationId: number, throughId: number) {
    await apiClient.get("/sanctum/csrf-cookie");
    await apiClient.patch(`/api/v1/job-applications/${applicationId}/messages/read`, { throughId });
  },
};
