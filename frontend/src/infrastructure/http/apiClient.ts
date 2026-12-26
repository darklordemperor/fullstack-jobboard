import axios from "axios";
import { parseWorkspace, workspaceSnapshot } from "./recruitingWorkspace";

export const apiClient = axios.create({
  baseURL: "/",
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
});

apiClient.interceptors.request.use((config) => {
  const url = config.url ?? "";
  if (/^\/api\/v1\/(?:employer\/(?:job-listings|applications|interviews|workday|message-templates|talent|people)|job-applications)(?:\/|$)/.test(url)) {
    const workspace = parseWorkspace(workspaceSnapshot());
    if (workspace) config.headers.set("X-Recruiting-Workspace", String(workspace.ownerId));
  }
  return config;
});

const CSRF_COOKIE_URL = "/sanctum/csrf-cookie";
const csrfToken = () => (typeof document === "undefined" ? "" : /(?:^|; )XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1] ?? "");
const tokensBefore = new WeakMap<object, string>();

apiClient.interceptors.request.use((config) => {
  if (config.url === CSRF_COOKIE_URL) tokensBefore.set(config, csrfToken());
  return config;
});

// Every answer brings a new token. Safari can take a moment before scripts can read it, and a
// request sent in between would go out without the token and be refused with status 419.
apiClient.interceptors.response.use(async (response) => {
  const before = tokensBefore.get(response.config);
  if (before !== undefined && typeof document !== "undefined") {
    for (let waited = 0; waited < 1000 && csrfToken() === before; waited += 20) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
  return response;
});
