import { describe, expect, it, vi } from "vitest";
import {
  createSavedJobsStore,
  type SavedJobsUseCasePort,
} from "@/features/jobs/presentation/store/savedJobsStore";

function createSavedJobsUseCaseStub(): {
  useCases: SavedJobsUseCasePort;
  listExecute: ReturnType<typeof vi.fn>;
  toggleExecute: ReturnType<typeof vi.fn>;
} {
  const listExecute = vi.fn<() => Promise<number[]>>();
  const toggleExecute = vi.fn<
    (jobListingId: number, currentlySaved: boolean) => Promise<number[]>
  >();

  return {
    useCases: {
      listSavedJobIds: { execute: listExecute },
      toggleSavedJob: { execute: toggleExecute },
    },
    listExecute,
    toggleExecute,
  };
}

describe("savedJobsStore", () => {
  it("loads saved job IDs and deduplicates concurrent load requests", async () => {
    const { useCases, listExecute } = createSavedJobsUseCaseStub();
    let resolveLoad!: (ids: number[]) => void;
    listExecute.mockImplementation(
      () =>
        new Promise<number[]>((resolve) => {
          resolveLoad = resolve;
        }),
    );

    const store = createSavedJobsStore(useCases);

    const firstPromise = store.getState().loadSavedJobs();
    const secondPromise = store.getState().loadSavedJobs();

    expect(store.getState().status).toBe("loading");
    expect(listExecute).toHaveBeenCalledTimes(1);

    resolveLoad([14, 8]);
    await expect(Promise.all([firstPromise, secondPromise])).resolves.toEqual([
      [14, 8],
      [14, 8],
    ]);

    expect(store.getState().savedJobIds).toEqual([14, 8]);
    expect(store.getState().status).toBe("ready");
  });

  it("optimistically toggles a saved job and reconciles with server IDs", async () => {
    const { useCases, toggleExecute } = createSavedJobsUseCaseStub();
    let resolveToggle!: (ids: number[]) => void;
    toggleExecute.mockImplementation(
      () =>
        new Promise<number[]>((resolve) => {
          resolveToggle = resolve;
        }),
    );

    const store = createSavedJobsStore(useCases);
    store.setState({ savedJobIds: [4], status: "ready" });

    const togglePromise = store.getState().toggleSavedJob(9);

    expect(store.getState().savedJobIds).toEqual([9, 4]);
    expect(store.getState().pendingJobIds).toEqual([9]);
    expect(toggleExecute).toHaveBeenCalledWith(9, false);

    resolveToggle([9, 4]);
    await togglePromise;

    expect(store.getState().savedJobIds).toEqual([9, 4]);
    expect(store.getState().pendingJobIds).toEqual([]);
  });

  it("rolls back optimistic bookmark state when the API call fails", async () => {
    const { useCases, toggleExecute } = createSavedJobsUseCaseStub();
    toggleExecute.mockRejectedValue(new Error("Network error"));

    const store = createSavedJobsStore(useCases);
    store.setState({ savedJobIds: [4, 2], status: "ready" });

    await store.getState().toggleSavedJob(4);

    expect(store.getState().savedJobIds).toEqual([4, 2]);
    expect(store.getState().pendingJobIds).toEqual([]);
    expect(store.getState().error).toBe("Could not update saved job state.");
  });

  it("keeps every overlapping save when replies arrive out of order", async () => {
    const { useCases, toggleExecute } = createSavedJobsUseCaseStub();
    const replies = new Map<number, (ids: number[]) => void>();
    toggleExecute.mockImplementation(
      (id) => new Promise<number[]>((resolve) => replies.set(id, resolve)),
    );
    const store = createSavedJobsStore(useCases);
    store.setState({ savedJobIds: [4], status: "ready" });

    const first = store.getState().toggleSavedJob(9);
    const second = store.getState().toggleSavedJob(7);
    replies.get(7)!([7, 9, 4]);
    await second;
    replies.get(9)!([9, 4]);
    await first;

    expect(store.getState().savedJobIds).toEqual([7, 9, 4]);
  });

  it("undoes only the failed change when another save succeeds", async () => {
    const { useCases, toggleExecute } = createSavedJobsUseCaseStub();
    let failFirst!: (error: Error) => void;
    toggleExecute
      .mockImplementationOnce(() => new Promise<number[]>((_, reject) => { failFirst = reject; }))
      .mockResolvedValueOnce([7, 4]);
    const store = createSavedJobsStore(useCases);
    store.setState({ savedJobIds: [4], status: "ready" });

    const first = store.getState().toggleSavedJob(9);
    await store.getState().toggleSavedJob(7);
    failFirst(new Error("Network error"));
    await first;

    expect(store.getState().savedJobIds).toEqual([7, 4]);
  });

  it("applies a save made while the list is loading after the list arrives", async () => {
    const { useCases, listExecute, toggleExecute } = createSavedJobsUseCaseStub();
    let resolveLoad!: (ids: number[]) => void;
    listExecute.mockImplementation(() => new Promise<number[]>((resolve) => { resolveLoad = resolve; }));
    toggleExecute.mockResolvedValue([9, 4]);
    const store = createSavedJobsStore(useCases);

    const load = store.getState().loadSavedJobs();
    const toggle = store.getState().toggleSavedJob(9);
    resolveLoad([4]);
    await Promise.all([load, toggle]);

    expect(store.getState().savedJobIds).toEqual([9, 4]);
  });
});
