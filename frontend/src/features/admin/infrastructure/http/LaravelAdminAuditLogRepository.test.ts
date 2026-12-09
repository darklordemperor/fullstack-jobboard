import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LaravelAdminAuditLogRepository } from "@/features/admin/infrastructure/http/LaravelAdminAuditLogRepository";

const client = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/infrastructure/http/apiClient", () => ({ apiClient: client }));

describe("LaravelAdminAuditLogRepository", () => {
  beforeEach(() => vi.resetAllMocks());

  it("maps the generated paginated audit contract", async () => {
    const data = {
      items: [
        {
          id: 1,
          actor: { userId: 1, name: "Platform Admin", email: "admin@example.com" },
          target: { userId: 8, name: "Jane Candidate", email: "jane@example.com" },
          action: "role_changed" as const,
          previousValue: "jobseeker",
          newValue: "employer",
          createdAt: "2026-11-08T12:00:00.000000Z",
        },
      ],
      pagination: { currentPage: 1, perPage: 10, lastPage: 1, total: 1 },
    };
    client.get.mockResolvedValue({
      data: { success: true, data, message: "OK", errors: null },
    });

    const result = await new LaravelAdminAuditLogRepository().list({
      search: "Jane",
      action: "role_changed",
      page: 1,
      perPage: 10,
    });

    expect(client.get).toHaveBeenCalledWith("/api/v1/admin/audit-entries", {
      params: { search: "Jane", action: "role_changed", page: 1, perPage: 10 },
    });
    expect(result).toEqual(data);
    expect(result.items[0].actor).not.toBe(data.items[0].actor);
  });

  it("converts Laravel failures into the admin application error", async () => {
    client.get.mockRejectedValue(
      new axios.AxiosError("Request failed", "ERR_BAD_RESPONSE", undefined, undefined, {
        data: { success: false, data: null, message: "Forbidden", errors: {} },
        status: 403,
        statusText: "Forbidden",
        headers: {},
        config: { headers: new axios.AxiosHeaders() },
      }),
    );

    await expect(
      new LaravelAdminAuditLogRepository().list({ page: 1, perPage: 10 }),
    ).rejects.toMatchObject({
      name: "AdminDashboardRequestError",
      message: "Forbidden",
      status: 403,
    });
  });
});
