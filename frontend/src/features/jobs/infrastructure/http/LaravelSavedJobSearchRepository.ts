import axios from "axios";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Schemas = components["schemas"];
export type SavedJobSearch = Schemas["SavedJobSearch"];
export type SaveJobSearchInput = Schemas["SaveJobSearchRequest"];

const endpoint = "/api/v1/jobseeker/saved-searches";

async function request<T>(send: () => Promise<T>): Promise<T> {
  try {
    return await send();
  } catch (error) {
    if (axios.isAxiosError<Schemas["ErrorEnvelope"]>(error)) {
      throw new Error(error.response?.data.message ?? "Saved searches could not be updated. Please try again.");
    }
    throw error;
  }
}

export const savedJobSearches = {
  list(): Promise<SavedJobSearch[]> {
    return request(async () => {
      const response = await apiClient.get<Schemas["SavedJobSearchCollectionEnvelope"]>(endpoint);
      return response.data.data.items;
    });
  },

  create(input: SaveJobSearchInput): Promise<SavedJobSearch> {
    return request(async () => {
      await apiClient.get("/sanctum/csrf-cookie");
      const response = await apiClient.post<Schemas["SavedJobSearchEnvelope"]>(endpoint, input);
      return response.data.data;
    });
  },

  setDigest(id: number, digestEnabled: boolean, delivery?: Schemas["SearchDelivery"]): Promise<SavedJobSearch> {
    return request(async () => {
      await apiClient.get("/sanctum/csrf-cookie");
      const response = await apiClient.patch<Schemas["SavedJobSearchEnvelope"]>(`${endpoint}/${id}`, { digestEnabled, ...(delivery && { delivery }) });
      return response.data.data;
    });
  },

  replace(id: number, input: Schemas["ReplaceSavedJobSearchRequest"]): Promise<SavedJobSearch> {
    return request(async () => {
      await apiClient.get("/sanctum/csrf-cookie");
      const response = await apiClient.put<Schemas["SavedJobSearchEnvelope"]>(`${endpoint}/${id}`, input);
      return response.data.data;
    });
  },

  remove(id: number): Promise<void> {
    return request(async () => {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.delete(`${endpoint}/${id}`);
    });
  },
};
