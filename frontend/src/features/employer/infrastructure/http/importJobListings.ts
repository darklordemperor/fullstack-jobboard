import axios from "axios";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Envelope = components["schemas"]["JobImportEnvelope"];
export type JobImport = Envelope["data"];
export type JobImportRow = JobImport["rows"][number];

/** Checks the file. With `save`, all its jobs also become drafts. */
export async function importJobListings(file: File, save: boolean): Promise<JobImport> {
  const form = new FormData();
  form.set("file", file);
  if (save) form.set("save", "1");
  try {
    await apiClient.get("/sanctum/csrf-cookie");
    const { data } = await apiClient.post<Envelope>("/api/v1/employer/job-listings/import", form, { headers: { "Content-Type": "multipart/form-data" } });
    return data.data;
  } catch (error) {
    const answer: unknown = axios.isAxiosError(error) ? error.response?.data : undefined;
    const reason = (answer as { errors?: { file?: string[] } } | undefined)?.errors?.file?.[0];
    throw new Error(reason ?? "The file could not be checked. Please try again.", { cause: error });
  }
}
