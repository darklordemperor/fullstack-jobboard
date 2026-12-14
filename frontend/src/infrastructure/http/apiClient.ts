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
  if (/^\/api\/v1\/(?:employer\/(?:job-listings|applications|interviews|workday|message-templates|talent)|job-applications)(?:\/|$)/.test(url)) {
    const workspace = parseWorkspace(workspaceSnapshot());
    if (workspace) config.headers.set("X-Recruiting-Workspace", String(workspace.ownerId));
  }
  return config;
});
