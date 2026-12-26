import { apiClient } from "@/infrastructure/http/apiClient";
import type { components, operations } from "@/infrastructure/http/generated/openapi";

export type ProfileSharing = components["schemas"]["ProfileSharing"];
export type SharedProfile = components["schemas"]["SharedProfile"];
export type PersonDetails = components["schemas"]["PersonDetails"];
export type PeoplePage = operations["listPeople"]["responses"][200]["content"]["application/json"]["data"];
export type PersonJob = operations["listPersonJobs"]["responses"][200]["content"]["application/json"]["data"]["jobs"][number];

const sharing = "/api/v1/jobseeker/profile-sharing";
const people = "/api/v1/people";
const messages = (person: number) => `/api/v1/employer/people/${person}/messages`;

async function read<T>(path: string, params?: Record<string, string | number>): Promise<T> {
  return (await apiClient.get<{ data: T }>(path, { params })).data.data;
}

export const sharedProfiles = {
  sharing: () => read<ProfileSharing>(sharing),
  async share(choice: ProfileSharing): Promise<ProfileSharing> {
    await apiClient.get("/sanctum/csrf-cookie");
    return (await apiClient.put<{ data: ProfileSharing }>(sharing, choice)).data.data;
  },
  list: (search: string, page: number) => read<PeoplePage>(people, { search, page }),
  find: (person: number) => read<PersonDetails>(`${people}/${person}`),
  resumeUrl: (person: number) => `${people}/${person}/resume`,
  jobs: async (person: number) => (await read<{ jobs: PersonJob[] }>(messages(person))).jobs,
  async write(person: number, listing: number, message: string): Promise<void> {
    await apiClient.get("/sanctum/csrf-cookie");
    await apiClient.post(messages(person), { listing, message });
  },
};
