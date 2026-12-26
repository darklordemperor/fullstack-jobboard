import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Envelope = components["schemas"]["FollowedCompaniesEnvelope"];
export type FollowedCompany = Envelope["data"]["companies"][number];
const path = "/api/v1/jobseeker/followed-companies";

export const followedCompanies = {
  async list(): Promise<FollowedCompany[]> {
    return (await apiClient.get<Envelope>(path)).data.data.companies;
  },
  async set(company: number, follow: boolean): Promise<FollowedCompany[]> {
    await apiClient.get("/sanctum/csrf-cookie");
    const { data } = follow ? await apiClient.put<Envelope>(`${path}/${company}`) : await apiClient.delete<Envelope>(`${path}/${company}`);
    return data.data.companies;
  },
};
