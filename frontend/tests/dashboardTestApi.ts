import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { onTestFinished } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
import { contractResponse, type Sample } from "./contractResponses";

export interface TestRequest { method: string; url: string; body: unknown; params: Record<string, unknown> }
export function dashboardApi(options: {
  mode?: Sample;
  failWrites?: boolean | ((request: TestRequest) => { message: string; errors: Record<string, string[]> } | undefined);
  respond?: (request: TestRequest, body: unknown) => unknown;
} = {}) {
  const requests: TestRequest[] = [];
  const original = apiClient.defaults.adapter;
  onTestFinished(() => { apiClient.defaults.adapter = original; });
  apiClient.defaults.adapter = async config => {
    const method = config.method ?? "get";
    const url = config.url ?? "";
    const request = { method, url, body: typeof config.data === "string" ? JSON.parse(config.data) : config.data, params: config.params ?? {} };
    requests.push(request);
    const response: AxiosResponse = { config, headers: new AxiosHeaders(), data: {}, status: 200, statusText: "OK" };
    const rejection = method === "get" ? undefined : typeof options.failWrites === "function"
      ? options.failWrites(request)
      : options.failWrites ? { message: "Change rejected", errors: { email: ["Email unavailable"] } } : undefined;
    if (rejection) {
      response.status = 422;
      response.data = rejection;
      throw new AxiosError(rejection.message, "ERR_BAD_REQUEST", config, {}, response);
    }
    const body = contractResponse(method, url, options.mode ?? "populated");
    response.data = options.respond ? options.respond(request, body) : body;
    return response;
  };
  return requests;
}
