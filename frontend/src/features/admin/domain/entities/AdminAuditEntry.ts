export type AdminAuditAction =
  | "role_changed"
  | "user_suspended"
  | "user_reactivated"
  | "listing_reviewed"
  | "appeal_resolved"
  | "digest_retry_requested"
  | "account_activity_viewed";

export interface AdminAuditUserSnapshot {
  userId: number | null;
  name: string;
  email: string;
}

export interface AdminAuditEntry {
  id: number;
  actor: AdminAuditUserSnapshot;
  target: AdminAuditUserSnapshot;
  action: AdminAuditAction;
  previousValue: string | null;
  newValue: string | null;
  createdAt: string;
}

export interface AdminAuditEntryFilters {
  search?: string;
  action?: AdminAuditAction;
  actorId?: number;
  from?: string;
  to?: string;
  page: number;
  perPage: number;
}

export interface AdminAuditEntryPage {
  items: AdminAuditEntry[];
  pagination: {
    currentPage: number;
    perPage: number;
    lastPage: number;
    total: number;
  };
}
