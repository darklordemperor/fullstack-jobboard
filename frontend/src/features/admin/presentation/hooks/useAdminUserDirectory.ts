"use client";

import { useEffect, useState } from "react";
import { listAdminUsers, updateAdminUser } from "@/features/admin/composition/adminDependencies";
import type { AdminUserPage, AdminUserRole, AdminUserStatus } from "@/features/admin/domain/entities/AdminDashboard";

/** Lives in the page so that filters survive a refresh of the dashboard. */
export function useAdminUserDirectory(refreshVersion: number, onChanged: () => void) {
  const [userSearchInput, setUserSearchInput] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userRole, setUserRole] = useState<AdminUserRole | "">("");
  const [userStatus, setUserStatus] = useState<AdminUserStatus | "">("");
  const [userPageNumber, setUserPageNumber] = useState(1);
  const [userDirectory, setUserDirectory] = useState<AdminUserPage | null>(null);
  const [userDirectoryLoading, setUserDirectoryLoading] = useState(true);

  const [pendingAction, setPendingAction] = useState<{
    userId: number;
    userName: string;
    type: "suspend" | "reactivate" | "role_change";
    newRole?: AdminUserRole;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    setActionLoading(true);
    setActionError(null);
    try {
      if (pendingAction.type === "suspend") {
        await updateAdminUser.execute(pendingAction.userId, { suspended: true });
      } else if (pendingAction.type === "reactivate") {
        await updateAdminUser.execute(pendingAction.userId, { suspended: false });
      } else if (pendingAction.type === "role_change" && pendingAction.newRole) {
        await updateAdminUser.execute(pendingAction.userId, {
          role: pendingAction.newRole,
        });
      }
      setPendingAction(null);
      onChanged();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update user.",
      );
    } finally {
      setActionLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalized = userSearchInput.trim();
      setUserSearch((current) => {
        if (current !== normalized) {
          setUserPageNumber(1);
          setUserDirectoryLoading(true);
        }
        return normalized;
      });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [userSearchInput]);

  useEffect(() => {
    let active = true;

    listAdminUsers
      .execute({
        search: userSearch || undefined,
        role: userRole || undefined,
        status: userStatus || undefined,
        page: userPageNumber,
        perPage: 10,
      })
      .then((result) => {
        if (active) setUserDirectory(result);
      })
      .catch(() => {
        if (active) setUserDirectory(null);
      })
      .finally(() => {
        if (active) setUserDirectoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshVersion, userPageNumber, userRole, userSearch, userStatus]);

  function changeRole(role: AdminUserRole | ""): void {
    setUserRole(role);
    setUserPageNumber(1);
    setUserDirectoryLoading(true);
  }

  function changeStatus(status: AdminUserStatus | ""): void {
    setUserStatus(status);
    setUserPageNumber(1);
    setUserDirectoryLoading(true);
  }

  function changePage(page: number): void {
    setUserDirectoryLoading(true);
    setUserPageNumber(page);
  }

  function cancelAction(): void {
    setPendingAction(null);
    setActionError(null);
  }

  return {
    userSearchInput, setUserSearchInput, userRole, changeRole, userStatus, changeStatus, userPageNumber, changePage,
    userDirectory, userDirectoryLoading, showLoading: () => setUserDirectoryLoading(true),
    pendingAction, setPendingAction, actionLoading, actionError, handleConfirmAction, cancelAction,
  };
}

export type AdminUserDirectoryState = ReturnType<typeof useAdminUserDirectory>;
