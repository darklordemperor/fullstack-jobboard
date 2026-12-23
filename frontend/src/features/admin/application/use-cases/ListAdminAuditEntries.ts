import type { AdminAuditLogRepository } from "@/features/admin/application/ports/AdminAuditLogRepository";
import type {
  AdminAuditEntryFilters,
  AdminAuditEntryPage,
} from "@/features/admin/domain/entities/AdminAuditEntry";

export class ListAdminAuditEntries {
  constructor(private readonly auditLog: AdminAuditLogRepository) {}

  execute(filters: AdminAuditEntryFilters): Promise<AdminAuditEntryPage> {
    return this.auditLog.list({
      ...filters,
      search: filters.search?.trim() || undefined,
    });
  }
}
