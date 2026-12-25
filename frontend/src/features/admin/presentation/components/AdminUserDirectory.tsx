"use client";

import { useState } from "react";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { AdminDashboard, AdminUserRole, AdminUserStatus } from "@/features/admin/domain/entities/AdminDashboard";
import { AdminAccountActivity } from "./AdminAccountActivity";
import type { AdminUserDirectoryState } from "../hooks/useAdminUserDirectory";

const dateFormatter = (locale: string) => new Intl.DateTimeFormat(locale, {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function statusClassName(status: AdminUserStatus): string {
  if (status === "suspended") {
    return "bg-rose-50 text-rose-700 ring-rose-200";
  }
  return status === "verified"
    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
    : "bg-amber-50 text-amber-700 ring-amber-200";
}

function roleClassName(role: AdminUserRole): string {
  if (role === "employer") return "bg-blue-50 text-blue-700";
  if (role === "admin") return "bg-slate-100 text-slate-700";
  return "bg-emerald-50 text-emerald-700";
}

function formatRole(role: AdminUserRole): string {
  return role === "jobseeker" ? "Jobseeker" : role.charAt(0).toUpperCase() + role.slice(1);
}

interface AdminUserDirectoryProps {
  directory: AdminUserDirectoryState;
  latestUsers: AdminDashboard["latestUsers"];
}

export function AdminUserDirectory({ directory, latestUsers }: AdminUserDirectoryProps) {
  const language = useJobSearchLanguage();
  const dates = dateFormatter(language === "th" ? "th-TH" : "en-US");
  const t = useJobBoardText();
  const [opened, open] = useState<{ id: number; name: string }>();
  const {
    userSearchInput, setUserSearchInput, userRole, changeRole, userStatus, changeStatus, userPageNumber, changePage,
    userDirectory, userDirectoryLoading, setPendingAction, actionLoading, actionError,
  } = directory;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-lg font-bold">{t("Platform user directory")}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("Search and filter registered accounts across every platform role.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div>
            <label htmlFor="admin-user-search" className="sr-only">
              {t("Search users by name or email")}
            </label>
            <input
              id="admin-user-search"
              name="search"
              type="search"
              placeholder={t("Search name or email…")}
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={userSearchInput}
              onChange={(event) => setUserSearchInput(event.target.value)}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 sm:w-52"
            />
          </div>
          <label className="sr-only" htmlFor="admin-user-role-filter">
            {t("Filter users by role")}
          </label>
          <select
            id="admin-user-role-filter"
            aria-label={t("Filter users by role")}
            value={userRole}
            onChange={(event) => {
              changeRole(event.target.value as AdminUserRole | "");
            }}
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
          >
            <option value="">{t("All roles")}</option>
            <option value="employer">{t("Employer")}</option>
            <option value="jobseeker">{t("Jobseeker")}</option>
            <option value="admin">{t("Admin")}</option>
          </select>
          <label className="sr-only" htmlFor="admin-user-status-filter">
            {t("Filter users by verification status")}
          </label>
          <select
            id="admin-user-status-filter"
            aria-label={t("Filter users by verification status")}
            value={userStatus}
            onChange={(event) => {
              changeStatus(event.target.value as AdminUserStatus | "");
            }}
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
          >
            <option value="">{t("All statuses")}</option>
            <option value="verified">{t("Verified")}</option>
            <option value="unverified">{t("Pending")}</option>
            <option value="suspended">{t("Suspended")}</option>
          </select>
        </div>
      </div>
      {actionError && (
        <div
          role="alert"
          className="mx-5 mb-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800"
        >
          {actionError}
        </div>
      )}
      {opened && <AdminAccountActivity key={opened.id} userId={opened.id} name={opened.name} onClose={() => open(undefined)} />}
      {(() => {
        const displayedUsers = userDirectory?.items ?? latestUsers;
        if (userDirectoryLoading && !userDirectory) {
          return (
            <LoadingSkeleton label={t("Loading user directory")} shape="rows" className="p-5" />
          );
        }
        if (displayedUsers.length === 0) {
          return (
            <p className="px-5 py-12 text-center text-sm font-medium text-slate-500">
              {t("No users match the selected filters.")}
            </p>
          );
        }
        return (
          <>
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="admin-users-table-caption"
              className="overflow-x-auto"
            >
              <table className="w-full min-w-[760px] text-left text-sm">
                <caption id="admin-users-table-caption" className="sr-only">
                  {t("Registered platform users directory")}
                </caption>
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">{t("Name")}</th>
                    <th className="px-5 py-3">{t("Email")}</th>
                    <th className="px-5 py-3">{t("Role")}</th>
                    <th className="px-5 py-3">{t("Joined")}</th>
                    <th className="px-5 py-3">{t("Status")}</th>
                    <th className="px-5 py-3">{t("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedUsers.map((user) => (
                    <tr key={user.id} className="transition hover:bg-slate-50">
                      <th scope="row" className="px-5 py-4 font-bold text-slate-950">
                        {user.name}
                      </th>
                      <td className="px-5 py-4 text-slate-600">{user.email}</td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${roleClassName(user.role)}`}>
                          {t(formatRole(user.role))}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {dates.format(new Date(user.createdAt))}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${statusClassName(user.status)}`}>
                          {user.status === "suspended" ? t("Suspended") : user.status === "verified" ? t("Verified") : t("Pending")}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Change role for ${user.name}`}
                            value={user.role}
                            disabled={actionLoading}
                            onChange={(e) => {
                              const nextRole = e.target.value as AdminUserRole;
                              if (nextRole !== user.role) {
                                setPendingAction({
                                  userId: user.id,
                                  userName: user.name,
                                  type: "role_change",
                                  newRole: nextRole,
                                });
                              }
                            }}
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:border-emerald-500"
                          >
                            <option value="jobseeker">{t("Jobseeker")}</option>
                            <option value="employer">{t("Employer")}</option>
                            <option value="admin">{t("Admin")}</option>
                          </select>
                          {user.role !== "admin" && (
                            <button type="button" aria-label={`${t("Account activity")}: ${user.name}`} onClick={() => open({ id: user.id, name: user.name })}
                              className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                              {t("Activity")}
                            </button>
                          )}
                          {user.status === "suspended" ? (
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() =>
                                setPendingAction({
                                  userId: user.id,
                                  userName: user.name,
                                  type: "reactivate",
                                })
                              }
                              className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              {t("Reactivate")}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() =>
                                setPendingAction({
                                  userId: user.id,
                                  userName: user.name,
                                  type: "suspend",
                                })
                              }
                              className="rounded border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              {t("Suspend")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {userDirectory && userDirectory.pagination.lastPage > 1 ? (
              <nav
                aria-label={t("User directory pages")}
                className="flex items-center justify-between border-t border-slate-200 px-5 py-3.5"
              >
                <button
                  type="button"
                  disabled={userPageNumber <= 1}
                  onClick={() => changePage(Math.max(1, userPageNumber - 1))}
                  className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  {t("Previous")}
                </button>
                <span className="text-xs text-slate-600">
                  {t("Page")} {userDirectory.pagination.currentPage} {t("of")} {userDirectory.pagination.lastPage} ({userDirectory.pagination.total} {t("total)")}
                </span>
                <button
                  type="button"
                  disabled={userPageNumber >= userDirectory.pagination.lastPage}
                  onClick={() => changePage(userPageNumber + 1)}
                  className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  {t("Next")}
                </button>
              </nav>
            ) : null}
          </>
        );
      })()}
    </section>
  );
}

/** Rendered by the page, so an open dialog survives a refresh of the dashboard. */
export function AdminUserActionDialog({ directory }: { directory: AdminUserDirectoryState }) {
  const language = useJobSearchLanguage();
  const t = useJobBoardText();
  const { pendingAction, actionLoading, handleConfirmAction, cancelAction } = directory;
  if (!pendingAction) return null;

  return (
    <ConfirmActionDialog
      isOpen={true}
      tone={pendingAction.type === "suspend" ? "danger" : "primary"}
      title={
        pendingAction.type === "suspend"
          ? `${t("Suspend")} ${pendingAction.userName}`
          : pendingAction.type === "reactivate"
          ? `${t("Reactivate")} ${pendingAction.userName}`
          : `${t("Change Role for")} ${pendingAction.userName}`
      }
      description={
        pendingAction.type === "suspend"
          ? t("Are you sure you want to suspend this user? They will be blocked from logging in and accessing their dashboard.")
          : pendingAction.type === "reactivate"
          ? t("Are you sure you want to reactivate this user? Their account access will be restored immediately.")
          : language === "th" ? `เปลี่ยนบทบาทของผู้ใช้นี้เป็น ${t(formatRole(pendingAction.newRole!))} หรือไม่`
          : `Are you sure you want to change this user's role to ${formatRole(pendingAction.newRole!)}?`
      }
      confirmLabel={
        actionLoading
          ? t("Processing…")
          : pendingAction.type === "suspend"
          ? t("Suspend Account")
          : pendingAction.type === "reactivate"
          ? t("Reactivate Account")
          : t("Confirm Role Change")
      }
      onConfirm={handleConfirmAction}
      onCancel={cancelAction}
    />
  );
}
