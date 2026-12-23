import axios from "axios";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Schemas = components["schemas"];
export type RecruitingTeam = Schemas["RecruitingTeamEnvelope"]["data"];
export type RecruitingPermissions = Schemas["RecruitingPermissions"];
export type RecruitingMember = Schemas["RecruitingTeamMember"];

const endpoint = "/api/v1/employer/team";

async function request<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (axios.isAxiosError<Schemas["ErrorEnvelope"]>(error)) {
      throw new Error(error.response?.data.message ?? "The recruiting team request could not be completed.");
    }
    throw error;
  }
}

async function mutate(action: () => Promise<unknown>): Promise<void> {
  await request(async () => {
    await apiClient.get("/sanctum/csrf-cookie");
    await action();
  });
}

export const recruitingTeam = {
  get(): Promise<RecruitingTeam> {
    return request(async () => {
      const { data } = await apiClient.get<Schemas["RecruitingTeamEnvelope"]>(endpoint);
      return data.data;
    });
  },
  invite(input: Schemas["InviteRecruiterRequest"]): Promise<void> {
    return mutate(() => apiClient.post(`${endpoint}/invitations`, input));
  },
  accept(id: number): Promise<void> {
    return mutate(() => apiClient.post(`${endpoint}/invitations/${id}/accept`));
  },
  acceptEmailInvitation(input: Schemas["AcceptRecruitingEmailInvitationRequest"]): Promise<void> {
    return mutate(() => apiClient.post(`${endpoint}/invitations/accept`, input));
  },
  resend(id: number): Promise<void> {
    return mutate(() => apiClient.post(`${endpoint}/invitations/${id}/resend`));
  },
  update(id: number, input: RecruitingPermissions): Promise<void> {
    return mutate(() => apiClient.patch(`${endpoint}/members/${id}`, input));
  },
  revoke(id: number): Promise<void> {
    return mutate(() => apiClient.delete(`${endpoint}/members/${id}`));
  },
};
