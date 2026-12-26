// @vitest-environment jsdom
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";

const adapter = apiClient.defaults.adapter;
const answer = (config: InternalAxiosRequestConfig) => ({ data: "", status: 204, statusText: "", headers: {}, config });
const token = () => /XSRF-TOKEN=(\w+)/.exec(document.cookie)?.[1];

beforeEach(() => { vi.useFakeTimers(); document.cookie = "XSRF-TOKEN=old"; });
afterEach(() => { vi.useRealTimers(); apiClient.defaults.adapter = adapter; document.cookie = "XSRF-TOKEN=; max-age=0"; });

it("waits until the page can read the new token, because Safari can show it late", async () => {
  apiClient.defaults.adapter = async (config) => {
    setTimeout(() => { document.cookie = "XSRF-TOKEN=new"; }, 60);
    return answer(config);
  };
  const seen = apiClient.get("/sanctum/csrf-cookie").then(token);
  await vi.advanceTimersByTimeAsync(200);
  expect(await seen).toBe("new");
});

it("goes on after a second when the token stays the same, and does not hold up other requests", async () => {
  apiClient.defaults.adapter = async (config) => answer(config);
  const done = vi.fn();
  void apiClient.get("/sanctum/csrf-cookie").then(done);
  await vi.advanceTimersByTimeAsync(900);
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(200);
  expect(done).toHaveBeenCalledOnce();

  const other = vi.fn();
  void apiClient.get("/api/v1/auth/me").then(other);
  await vi.advanceTimersByTimeAsync(0);
  expect(other).toHaveBeenCalledOnce();
});

it("passes a failure on at once", async () => {
  apiClient.defaults.adapter = async () => { throw new AxiosError("Offline"); };
  await expect(apiClient.get("/sanctum/csrf-cookie")).rejects.toThrow("Offline");
});
