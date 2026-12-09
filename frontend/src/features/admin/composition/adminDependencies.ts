import { GetAdminDashboard } from "@/features/admin/application/use-cases/GetAdminDashboard";
import { ListAdminAuditEntries } from "@/features/admin/application/use-cases/ListAdminAuditEntries";
import { ListAdminUsers } from "@/features/admin/application/use-cases/ListAdminUsers";
import { UpdateAdminUser } from "@/features/admin/application/use-cases/UpdateAdminUser";
import { LaravelAdminDashboardRepository } from "@/features/admin/infrastructure/http/LaravelAdminDashboardRepository";
import { LaravelAdminAuditLogRepository } from "@/features/admin/infrastructure/http/LaravelAdminAuditLogRepository";

const repository = new LaravelAdminDashboardRepository();
const auditLogRepository = new LaravelAdminAuditLogRepository();

export const getAdminDashboard = new GetAdminDashboard(repository);
export const listAdminAuditEntries = new ListAdminAuditEntries(auditLogRepository);
export const listAdminUsers = new ListAdminUsers(repository);
export const updateAdminUser = new UpdateAdminUser(repository);
