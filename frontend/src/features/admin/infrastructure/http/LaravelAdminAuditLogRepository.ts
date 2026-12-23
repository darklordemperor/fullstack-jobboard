import axios from "axios";
import { AdminDashboardRequestError } from "@/features/admin/application/errors/AdminDashboardRequestError";
import type { AdminAuditLogRepository } from "@/features/admin/application/ports/AdminAuditLogRepository";
import type {
  AdminAuditEntryFilters,
  AdminAuditEntryPage,
} from "@/features/admin/domain/entities/AdminAuditEntry";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components, operations } from "@/infrastructure/http/generated/openapi";

type AdminAuditEntryCollectionEnvelope =
  components["schemas"]["AdminAuditEntryCollectionEnvelope"];
type AdminAuditEntriesQuery = NonNullable<
  operations["listAdminAuditEntries"]["parameters"]["query"]
>;
type LaravelErrorResponse = components["schemas"]["ErrorEnvelope"];

export class LaravelAdminAuditLogRepository implements AdminAuditLogRepository {
  async list(filters: AdminAuditEntryFilters): Promise<AdminAuditEntryPage> {
    try {
      const params: AdminAuditEntriesQuery = {
        search: filters.search,
        action: filters.action,
        ...(filters.actorId ? { actorId: filters.actorId } : {}),
        ...(filters.from ? { from: filters.from } : {}),
        ...(filters.to ? { to: filters.to } : {}),
        page: filters.page,
        perPage: filters.perPage,
      };
      const response = await apiClient.get<AdminAuditEntryCollectionEnvelope>(
        "/api/v1/admin/audit-entries",
        { params },
      );

      return {
        items: response.data.data.items.map((entry) => ({
          ...entry,
          actor: { ...entry.actor },
          target: { ...entry.target },
        })),
        pagination: { ...response.data.data.pagination },
      };
    } catch (error) {
      if (axios.isAxiosError<LaravelErrorResponse>(error)) {
        throw new AdminDashboardRequestError(
          error.response?.data.message ??
            error.message ??
            "Unable to load admin audit history.",
          error.response?.status,
          error.response?.data.errors ?? {},
        );
      }

      throw error;
    }
  }
}
