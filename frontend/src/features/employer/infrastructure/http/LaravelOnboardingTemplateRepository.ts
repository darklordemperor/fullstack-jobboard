import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Envelope = components["schemas"]["OnboardingTemplateEnvelope"];
export type OnboardingTemplateTask = Envelope["data"]["tasks"][number];
const endpoint = "/api/v1/employer/onboarding-template";

export const onboardingTemplate = {
  async get(signal: AbortSignal): Promise<OnboardingTemplateTask[]> {
    const { data } = await apiClient.get<Envelope>(endpoint, { signal });
    return data.data.tasks;
  },
  async save(tasks: OnboardingTemplateTask[]): Promise<OnboardingTemplateTask[]> {
    await apiClient.get("/sanctum/csrf-cookie");
    const { data } = await apiClient.put<Envelope>(endpoint, { tasks });
    return data.data.tasks;
  },
};
