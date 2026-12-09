import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Schemas = components["schemas"];

export const interviewFeedback = {
  async list(interviewId: number, page: number) {
    const response = await apiClient.get<Schemas["InterviewFeedbackHistoryEnvelope"]>(`/api/v1/employer/interviews/${interviewId}/feedback`, { params: { page } });
    return response.data.data;
  },
  async save(interviewId: number, input: Schemas["InterviewFeedbackInput"]) {
    await apiClient.get("/sanctum/csrf-cookie");
    const response = await apiClient.post<Schemas["InterviewFeedbackEnvelope"]>(`/api/v1/employer/interviews/${interviewId}/feedback`, input);
    return response.data.data;
  },
};
