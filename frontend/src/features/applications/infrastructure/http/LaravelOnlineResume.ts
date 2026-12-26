import type {
  OnlineResume, ResumeAbout, ResumeDesiredJob, ResumeEducationFields, ResumeExtraFields, ResumeJobFields, ResumeLanguage, ResumePersonal, ResumeSkill, ResumeTest,
} from "@/features/applications/domain/entities/OnlineResume";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

/** What each request sends. */
export interface ResumeSectionFields {
  personal: ResumePersonal;
  about: ResumeAbout;
  skills: { items: ResumeSkill[] };
  languages: { items: ResumeLanguage[] };
  tests: { items: ResumeTest[] };
  desiredJob: ResumeDesiredJob;
}
export interface ResumeEntryFields {
  work: ResumeJobFields;
  education: ResumeEducationFields;
  extras: ResumeExtraFields;
}

const endpoint = "/api/v1/jobseeker/online-resume";
type Reply = { data: components["schemas"]["OnlineResume"] };
type Method = "post" | "put" | "delete";

async function send(method: Method, path: string, data?: unknown): Promise<OnlineResume> {
  await apiClient.get("/sanctum/csrf-cookie");
  // The client sends JSON by default, which would drop the picture.
  const headers = data instanceof FormData ? { "Content-Type": "multipart/form-data" } : undefined;
  return (await apiClient.request<Reply>({ method, url: endpoint + path, data, headers })).data.data;
}

export const onlineResumes = {
  get: async (signal?: AbortSignal): Promise<OnlineResume> => (await apiClient.get<Reply>(endpoint, { signal })).data.data,
  saveSection: <S extends keyof ResumeSectionFields>(section: S, fields: ResumeSectionFields[S]) => send("put", `/${section}`, fields),
  saveEntry: <S extends keyof ResumeEntryFields>(section: S, id: string, fields: ResumeEntryFields[S]) => send("put", `/${section}/${id}`, fields),
  removeEntry: (section: keyof ResumeEntryFields, id: string) => send("delete", `/${section}/${id}`),
  savePhoto(photo: Blob) {
    const form = new FormData();
    form.set("photo", photo, "photo");
    return send("post", "/photo", form);
  },
  removePhoto: () => send("delete", "/photo"),
  /** Job fields that open listings use, so a chosen field can match them. */
  jobFields: async () => (await apiClient.get<{ data: { facets: { categories: string[] } } }>("/api/v1/job-listings", { params: { perPage: 1 } })).data.data.facets.categories,
};
