import type {
  AdminAuditEntryFilters,
  AdminAuditEntryPage,
} from "@/features/admin/domain/entities/AdminAuditEntry";

export interface AdminAuditLogRepository {
  list(filters: AdminAuditEntryFilters): Promise<AdminAuditEntryPage>;
}
