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
  async send(applicationId: number, input: Schemas["ApplicationMessageInput"], attachment?: File) {
    await apiClient.get("/sanctum/csrf-cookie");
    const payload = attachment ? new FormData() : input;
    if (payload instanceof FormData && attachment) {
      payload.set("clientKey", input.clientKey);
      payload.set("body", input.body);
      payload.set("attachment", attachment);
    }
    const response = await apiClient.post<Schemas["ApplicationMessageEnvelope"]>(`/api/v1/job-applications/${applicationId}/messages`, payload,
      attachment ? { headers: { "Content-Type": "multipart/form-data" } } : undefined);
    return response.data.data;
  },
  async downloadAttachment(applicationId: number, messageId: number, name: string) {
    const { data } = await apiClient.get<Blob>(`/api/v1/job-applications/${applicationId}/messages/${messageId}/attachment`, { responseType: "blob" });
    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  async markRead(applicationId: number, throughId: number) {
    await apiClient.get("/sanctum/csrf-cookie");
    await apiClient.patch(`/api/v1/job-applications/${applicationId}/messages/read`, { throughId });
  },
};
