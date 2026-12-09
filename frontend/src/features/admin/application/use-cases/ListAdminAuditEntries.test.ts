import { describe, expect, it, vi } from "vitest";
import type { AdminAuditLogRepository } from "@/features/admin/application/ports/AdminAuditLogRepository";
import { ListAdminAuditEntries } from "@/features/admin/application/use-cases/ListAdminAuditEntries";
import type { AdminAuditEntryPage } from "@/features/admin/domain/entities/AdminAuditEntry";

const page: AdminAuditEntryPage = {
  items: [],
  pagination: { currentPage: 1, perPage: 10, lastPage: 1, total: 0 },
};

describe("ListAdminAuditEntries", () => {
  it("normalizes search text before crossing the repository port", async () => {
    const repository: AdminAuditLogRepository = {
      list: vi.fn().mockResolvedValue(page),
    };

    await expect(
      new ListAdminAuditEntries(repository).execute({
        search: "  Jane  ",
        action: "role_changed",
        page: 1,
        perPage: 10,
      }),
    ).resolves.toBe(page);

    expect(repository.list).toHaveBeenCalledWith({
      search: "Jane",
      action: "role_changed",
      page: 1,
      perPage: 10,
    });
  });
});
