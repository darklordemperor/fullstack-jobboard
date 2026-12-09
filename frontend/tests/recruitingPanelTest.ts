import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((accept, fail) => { resolve = accept; reject = fail; });
  return { promise, resolve, reject };
}

export function mockPanelApi(read: (url: string) => unknown) {
  const get = vi.spyOn(apiClient, "get").mockImplementation(async (url) => ({
    data: { data: url === "/sanctum/csrf-cookie" ? null : await read(url) },
  }));
  const post = vi.spyOn(apiClient, "post").mockResolvedValue({});
  return { get, post };
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});
