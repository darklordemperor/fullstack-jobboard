"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { listAdminAuditEntries } from "@/features/admin/composition/adminDependencies";
import type {
  AdminAuditAction,
  AdminAuditEntryPage,
} from "@/features/admin/domain/entities/AdminAuditEntry";

const auditDateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

function actionLabel(action: AdminAuditAction): string {
  const labels: Record<AdminAuditAction, string> = {
    role_changed: "Role changed",
    user_suspended: "User suspended",
    user_reactivated: "User reactivated",
    listing_reviewed: "Listing reviewed",
    appeal_resolved: "Moderation appeal resolved",
    digest_retry_requested: "Digest retry requested",
    account_activity_viewed: "Account activity opened",
  };

  return labels[action];
}

function actionClassName(action: AdminAuditAction): string {
  if (action === "user_suspended") return "bg-rose-50 text-rose-700 ring-rose-200";
  if (action === "user_reactivated") {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }

  return "bg-blue-50 text-blue-700 ring-blue-200";
}

export function AdminAuditLogPanel({ refreshVersion = 0, fullPage = false }: { refreshVersion?: number; fullPage?: boolean }) {
  const t = useJobBoardText();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<AdminAuditAction | "">("");
  const [actorId, setActorId] = useState<number>();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filters, setFilters] = useState<{ actorId?: number; from?: string; to?: string }>({});
  const [dateError, setDateError] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);
  const [page, setPage] = useState<AdminAuditEntryPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalized = searchInput.trim();
      setSearch((current) => {
        if (current !== normalized) {
          setPageNumber(1);
          setLoading(true);
          setError(null);
        }
        return normalized;
      });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;

    listAdminAuditEntries
      .execute({
        search: search || undefined,
        action: action || undefined,
        ...filters,
        page: pageNumber,
        perPage: 10,
      })
      .then((result) => {
        if (active) {
          setPage(result);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Unable to load audit history.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [action, filters, pageNumber, refreshVersion, search]);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-lg font-bold">{t("Admin audit log")}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("Account changes, listing reviews, and digest retries.")}
          </p>
          {!fullPage && <Link href="/admin/audit-log" className="mt-2 inline-block text-sm font-semibold text-emerald-800 underline">{t("Open audit log")}</Link>}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <label className="sr-only" htmlFor="admin-audit-search">
            {t("Search audit history by actor or target")}
          </label>
          <input
            id="admin-audit-search"
            type="search"
            placeholder={t("Search actor or target…")}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 sm:w-52"
          />
          <label className="sr-only" htmlFor="admin-audit-action-filter">
            {t("Filter audit history by action")}
          </label>
          <select
            id="admin-audit-action-filter"
            aria-label={t("Filter audit history by action")}
            value={action}
            onChange={(event) => {
              setAction(event.target.value as AdminAuditAction | "");
              setPageNumber(1);
              setLoading(true);
              setError(null);
            }}
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
          >
            <option value="">{t("All actions")}</option>
            <option value="role_changed">{t("Role changes")}</option>
            <option value="user_suspended">{t("Suspensions")}</option>
            <option value="user_reactivated">{t("Reactivations")}</option>
            <option value="listing_reviewed">{t("Listing reviews")}</option>
            <option value="appeal_resolved">{t("Moderation appeals")}</option>
            <option value="digest_retry_requested">{t("Digest retries")}</option>
            <option value="account_activity_viewed">{t("Account activity")}</option>
          </select>
        </div>
      </div>
      {fullPage && (
        <form onSubmit={(event) => {
          event.preventDefault();
          if (from && to && from > to) {
            setDateError(true);
            return;
          }
          setDateError(false);
          setError(null);
          setLoading(true);
          setPageNumber(1);
          setFilters({ actorId, from: from || undefined, to: to || undefined });
        }} className="border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm font-semibold">{t("Actor ID")}
              <input type="number" min={1} step={1} onChange={(event) => setActorId(event.target.valueAsNumber || undefined)} className="max-w-28 rounded-md border border-slate-300 px-2 py-2" />
            </label>
            <label className="grid gap-1 text-sm font-semibold">{t("From (UTC)")}
              <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="rounded-md border border-slate-300 px-2 py-2" />
            </label>
            <label className="grid gap-1 text-sm font-semibold">{t("To (UTC)")}
              <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="rounded-md border border-slate-300 px-2 py-2" />
            </label>
            <button type="submit" className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white">{t("Apply filters")}</button>
          </div>
          {dateError && <p role="alert" className="mt-2 text-sm text-rose-800">{t("The end date must be on or after the start date.")}</p>}
        </form>
      )}

      {error ? (
        <div role="alert" className="m-5 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">
          {error}
        </div>
      ) : loading && !page ? (
        <LoadingSkeleton label={t("Loading admin audit history")} shape="rows" className="p-5" />
      ) : page?.items.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm font-medium text-slate-500">
          {t("No admin actions match the selected filters.")}
        </p>
      ) : (
        <>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="admin-audit-table-caption"
            className="overflow-x-auto"
          >
            <table className="w-full min-w-[760px] text-left text-sm">
              <caption id="admin-audit-table-caption" className="sr-only">
                {t("Immutable admin audit history")}
              </caption>
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">{t("Time")}</th>
                  <th className="px-5 py-3">{t("Actor")}</th>
                  <th className="px-5 py-3">{t("Action")}</th>
                  <th className="px-5 py-3">{t("Target")}</th>
                  <th className="px-5 py-3">{t("Change")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {page?.items.map((entry) => (
                  <tr key={entry.id} className="align-top hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {auditDateFormatter.format(new Date(entry.createdAt))}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-bold text-slate-900">{entry.actor.name}</p>
                      <p className="text-xs text-slate-500">{entry.actor.email}</p>
                      {fullPage && entry.actor.userId && <p className="text-xs text-slate-500">{t("ID")} {entry.actor.userId}</p>}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${actionClassName(entry.action)}`}>
                        {actionLabel(entry.action)}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-bold text-slate-900">{entry.target.name}</p>
                      <p className="text-xs text-slate-500">{entry.target.email}</p>
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      <span className="font-medium">{entry.previousValue ?? "—"}</span>
                      <span className="px-2 text-slate-400" aria-hidden="true">→</span>
                      <span className="font-bold">{entry.newValue ?? "—"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {page && page.pagination.lastPage > 1 ? (
            <nav
              aria-label={t("Admin audit pages")}
              className="flex items-center justify-between border-t border-slate-200 px-5 py-3.5"
            >
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  setPageNumber((current) => Math.max(1, current - 1));
                }}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                {t("Previous")}
              </button>
              <span className="text-xs text-slate-600">
                {t("Page")} {page.pagination.currentPage} {t("of")} {page.pagination.lastPage} ({page.pagination.total} {t("total)")}
              </span>
              <button
                type="button"
                disabled={pageNumber >= page.pagination.lastPage}
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  setPageNumber((current) => current + 1);
                }}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                {t("Next")}
              </button>
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}
