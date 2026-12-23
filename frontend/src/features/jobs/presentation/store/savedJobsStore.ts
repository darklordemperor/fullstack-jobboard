"use client";

import { create } from "zustand";
import {
  listSavedJobIds,
  toggleSavedJob,
} from "@/features/jobs/composition/jobDependencies";

export interface SavedJobsUseCasePort {
  listSavedJobIds: {
    execute(): Promise<number[]>;
  };
  toggleSavedJob: {
    execute(jobListingId: number, currentlySaved: boolean): Promise<number[]>;
  };
}

export type SavedJobsStatus = "idle" | "loading" | "ready" | "error";

export interface SavedJobsStoreState {
  savedJobIds: number[];
  status: SavedJobsStatus;
  pendingJobIds: number[];
  error: string | null;
  loadSavedJobs: (force?: boolean) => Promise<number[]>;
  toggleSavedJob: (jobListingId: number) => Promise<void>;
  resetSavedJobs: () => void;
}

function withSavedState(jobIds: number[], jobListingId: number, saved: boolean): number[] {
  if (saved) {
    return jobIds.includes(jobListingId) ? jobIds : [jobListingId, ...jobIds];
  }

  return jobIds.filter((id) => id !== jobListingId);
}

export function createSavedJobsStore(useCases: SavedJobsUseCasePort) {
  let inflightLoadPromise: Promise<number[]> | null = null;

  return create<SavedJobsStoreState>((set, get) => ({
    savedJobIds: [],
    status: "idle",
    pendingJobIds: [],
    error: null,

    loadSavedJobs: async (force = false) => {
      const currentState = get();
      if (!force && currentState.status === "ready") {
        return currentState.savedJobIds;
      }

      if (!force && inflightLoadPromise) {
        return inflightLoadPromise;
      }

      set({ status: "loading", error: null });

      inflightLoadPromise = useCases.listSavedJobIds
        .execute()
        .then((jobIds) => {
          set({
            savedJobIds: jobIds,
            status: "ready",
            error: null,
          });
          return jobIds;
        })
        .catch(() => {
          set({
            status: "error",
            error: "Unable to load saved jobs.",
          });
          return get().savedJobIds;
        })
        .finally(() => {
          inflightLoadPromise = null;
        });

      return inflightLoadPromise;
    },

    toggleSavedJob: async (jobListingId: number) => {
      // A list that is still loading would overwrite this change when it arrives.
      if (inflightLoadPromise) {
        await inflightLoadPromise;
      }

      const { savedJobIds, pendingJobIds } = get();
      if (pendingJobIds.includes(jobListingId)) {
        return;
      }

      const currentlySaved = savedJobIds.includes(jobListingId);

      set({
        savedJobIds: withSavedState(savedJobIds, jobListingId, !currentlySaved),
        pendingJobIds: [...pendingJobIds, jobListingId],
        error: null,
      });

      try {
        const authoritativeIds = await useCases.toggleSavedJob.execute(
          jobListingId,
          currentlySaved,
        );
        // Replies can arrive out of order, so each one updates only its own job.
        set((state) => ({
          savedJobIds: withSavedState(
            state.savedJobIds,
            jobListingId,
            authoritativeIds.includes(jobListingId),
          ),
          status: "ready",
          pendingJobIds: state.pendingJobIds.filter((id) => id !== jobListingId),
        }));
      } catch {
        set((state) => ({
          savedJobIds: withSavedState(state.savedJobIds, jobListingId, currentlySaved),
          pendingJobIds: state.pendingJobIds.filter((id) => id !== jobListingId),
          error: "Could not update saved job state.",
        }));
      }
    },

    resetSavedJobs: () => {
      inflightLoadPromise = null;
      set({
        savedJobIds: [],
        status: "idle",
        pendingJobIds: [],
        error: null,
      });
    },
  }));
}

export const useSavedJobsStore = createSavedJobsStore({
  listSavedJobIds,
  toggleSavedJob,
});
