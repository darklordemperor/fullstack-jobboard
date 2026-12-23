import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
import { LaravelAdminAuditLogRepository } from "@/features/admin/infrastructure/http/LaravelAdminAuditLogRepository";
import { LaravelAdminDashboardRepository } from "@/features/admin/infrastructure/http/LaravelAdminDashboardRepository";
import { LaravelNotificationRepository } from "@/features/notifications/infrastructure/http/LaravelNotificationRepository";
import { LaravelAuthRepository } from "@/features/auth/infrastructure/http/LaravelAuthRepository";
import { LaravelEmployerJobRepository } from "@/features/employer/infrastructure/http/LaravelEmployerJobRepository";
import { LaravelJobApplicationRepository } from "@/features/applications/infrastructure/http/LaravelJobApplicationRepository";
import { LaravelInterviewRepository } from "@/features/interviews/infrastructure/http/LaravelInterviewRepository";

const pagination = { page: 1, perPage: 10 };
const admin = new LaravelAdminDashboardRepository();
const notifications = new LaravelNotificationRepository();
const operations = [
  ["analytics", () => admin.getDashboard()], ["directory", () => admin.listUsers(pagination)],
  ["role update", () => admin.updateUser(9, { role: "employer" })],
  ["audit", () => new LaravelAdminAuditLogRepository().list(pagination)],
  ["notification history", () => notifications.list()], ["read receipt", () => notifications.markAsRead("notice")],
  ["mark all", () => notifications.markAllAsRead()], ["session", () => new LaravelAuthRepository().getCurrentUser()],
  ["owned listing", () => new LaravelEmployerJobRepository().getById(42)],
  ["application", () => new LaravelJobApplicationRepository().getDetail(73, 1)],
  ["interviews", () => new LaravelInterviewRepository().listForCandidate(pagination)],
] as const;

afterEach(() => { vi.restoreAllMocks(); });
for (const kind of ["API response", "network", "missing message", "unexpected"] as const) {
  it.each(operations)("preserves the " + kind + " failure for %s", async (_, operation) => {
    const failure = kind === "unexpected" ? new Error("Unexpected failure") : {
      isAxiosError: true, message: kind === "network" ? "Disconnected" : undefined,
      response: kind === "API response" ? { status: 403, data: { message: "Access restricted", errors: { role: ["Forbidden"] } } } : undefined,
    };
    for (const method of ["get", "post", "patch"] as const) vi.spyOn(apiClient, method).mockRejectedValue(failure);
    const request = operation();
    if (kind === "unexpected") await expect(request).rejects.toBe(failure);
    else if (kind === "API response") await expect(request).rejects.toMatchObject({ message: "Access restricted", status: 403 });
    else if (kind === "network") await expect(request).rejects.toThrow("Disconnected");
    else await expect(request).rejects.toThrow(/\S/);
  });
}
