"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import {
  closeEmployerJob,
  keepEmployerJobOpen,
  listEmployerJobs,
  publishEmployerJob,
} from "@/features/employer/composition/employerDependencies";
import type {
  EmployerJobListingPage,
  EmployerJobListingSummary,
  EmployerJobStatus,
} from "@/features/employer/domain/entities/EmployerJobListing";
import { EmployerJobsTable, statusLabels } from "@/features/employer/presentation/components/EmployerJobsTable";
import { useRecruitingWorkspace } from "@/features/employer/presentation/hooks/useRecruitingWorkspace";

const jobActions = {
  publish: { run: (id: number) => publishEmployerJob.execute(id), error: "The job listing could not be published." },
  keepOpen: { run: (id: number) => keepEmployerJobOpen.execute(id), error: "The job listing could not be kept open." },
  close: { run: (id: number) => closeEmployerJob.execute(id), error: "The job listing could not be closed." },
};

function LoadingRows() {
  const t = useJobBoardText();
  return <LoadingSkeleton label={t("Loading job listings…")} shape="rows" className="p-5" />;
}

export default function EmployerJobsPage() {
  const t = useJobBoardText();
  const workspace = useRecruitingWorkspace();
  const canManageListings = workspace?.manageListings ?? true;
  const canManageApplications = workspace?.manageApplications ?? true;
  const [status, setStatus] = useState<EmployerJobStatus | undefined>();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<EmployerJobListingPage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [actionJobId, setActionJobId] = useState<number | null>(null);
  const requiresEmailVerification = useAuthStore((state) => state.user?.emailVerified === false);
  const [pendingCloseJob, setPendingCloseJob] =
    useState<EmployerJobListingSummary | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  useEffect(() => {
    let isCurrentRequest = true;

    listEmployerJobs
      .execute({
        status,
        search: debouncedSearch || undefined,
        page,
        perPage: 10,
      })
      .then((response) => {
        if (isCurrentRequest) {
          setResult(response);
          setError(null);
        }
      })
      .catch(() => {
        if (isCurrentRequest) {
          setError("We could not load your job listings. Please try again.");
        }
      })
      .finally(() => {
        if (isCurrentRequest) {
          setIsLoading(false);
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [debouncedSearch, page, reloadToken, status]);

  const changeStatus = (nextStatus?: EmployerJobStatus): void => {
    if (nextStatus === status && page === 1) return;
    setIsLoading(true);
    setStatus(nextStatus);
    setPage(1);
  };

  const changeSearch = (value: string): void => {
    setIsLoading(true);
    setSearchInput(value);
    setPage(1);
  };

  const reload = (): void => {
    setIsLoading(true);
    setReloadToken((token) => token + 1);
  };

  const runAction = async (jobId: number, action: keyof typeof jobActions): Promise<void> => {
    setActionJobId(jobId);
    setError(null);

    try {
      await jobActions[action].run(jobId);
      reload();
    } catch {
      setError(jobActions[action].error);
    } finally {
      setActionJobId(null);
    }
  };

  const counts = result?.counts;

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-7 text-slate-950 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
          <div>
            <h1 className="mt-1 text-3xl font-bold">{t("Manage job posts")}</h1>
            <p className="mt-2 text-sm text-slate-500">
              {canManageListings ? t("Create drafts, publish openings, and close completed searches.") : t("Open a listing to review its applications.")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
          {canManageApplications && <Link href="/employer/analytics" className="rounded-md bg-emerald-800 px-5 py-2.5 text-center text-sm font-bold text-white">{t("Recruitment analytics")}</Link>}
          {canManageApplications && <Link
            href="/employer/jobs/hiring-report"
            className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-center text-sm font-bold text-emerald-800 hover:bg-emerald-50"
          >
            {t("Workspace hiring report")}
          </Link>}
          {canManageListings ? <Link
            href="/employer/jobs/import"
            className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-center text-sm font-bold text-emerald-800 hover:bg-emerald-50"
          >
            {t("Import jobs from a file")}
          </Link> : null}
          {canManageListings ? <Link
            href="/employer/jobs/new"
            className="rounded-md bg-slate-950 px-5 py-2.5 text-center text-sm font-bold text-white hover:bg-slate-800"
          >
            {t("Create job listing")}
          </Link> : null}
          </div>
        </header>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([
            ["All listings", counts?.total, undefined],
            ["Published", counts?.published, "published"],
            ["Drafts", counts?.draft, "draft"],
            ["Closed", counts?.closed, "closed"],
          ] as const).map(([label, value, filter]) => (
            <button
              key={label}
              type="button"
              onClick={() => changeStatus(filter)}
              className={`rounded-lg border bg-white p-4 text-left shadow-sm transition ${status === filter ? "border-emerald-500 ring-2 ring-emerald-100" : "border-slate-200 hover:border-emerald-200"}`}
            >
              <p className="text-sm font-semibold text-slate-500">{t(label)}</p>
              <p className="mt-3 text-3xl font-bold">{value ?? "—"}</p>
            </button>
          ))}
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-6 flex flex-col justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 sm:flex-row sm:items-center"
          >
            <span>{t(error)}</span>
            <button type="button" onClick={reload} className="font-bold underline">
              {t("Try again")}
            </button>
          </div>
        ) : null}

        <section className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center">
            <div>
              <h2 id="employer-job-listings-heading" className="text-lg font-bold">
                {t("Job listings")}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {t("Showing")} {status ? t(statusLabels[status]).toLowerCase() : t("all")} {t("listings")}
                {debouncedSearch ? ` ${t("matching")} "${debouncedSearch}"` : ""}.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative">
                <input
                  type="search"
                  aria-label={t("Search owned job listings")}
                  placeholder={t("Search title, location, or category…")}
                  value={searchInput}
                  onChange={(event) => changeSearch(event.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 sm:w-72"
                />
                {searchInput ? (
                  <button
                    type="button"
                    onClick={() => changeSearch("")}
                    className="mt-1 text-xs font-semibold text-emerald-700 hover:underline sm:ml-2 sm:mt-0"
                  >
                    {t("Clear")}
                  </button>
                ) : null}
              </div>
              <select
                aria-label={t("Filter job listings by status")}
                value={status ?? ""}
                onChange={(event) =>
                  changeStatus((event.target.value || undefined) as EmployerJobStatus | undefined)
                }
                className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              >
                <option value="">{t("All statuses")}</option>
                <option value="published">{t("Published")}</option>
                <option value="draft">{t("Draft")}</option>
                <option value="closed">{t("Closed")}</option>
              </select>
            </div>
          </div>

          {isLoading ? <LoadingRows /> : null}

          {!isLoading && result?.items.length === 0 ? (
            <div className="p-12 text-center">
              <h3 className="text-lg font-bold">{t("No job listings found")}</h3>
              <p className="mt-2 text-sm text-slate-500">
                {canManageListings ? t("Create a listing or adjust your search and status filters.") : t("Adjust your search and status filters.")}
              </p>
              {canManageListings ? <Link
                href="/employer/jobs/new"
                className="mt-5 inline-flex rounded-md bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white"
              >
                {t("Create your first listing")}
              </Link> : null}
            </div>
          ) : null}

          {!isLoading && result && result.items.length > 0 ? (
            <EmployerJobsTable
              jobs={result.items}
              canManageListings={canManageListings}
              canManageApplications={canManageApplications}
              requiresEmailVerification={requiresEmailVerification}
              actionJobId={actionJobId}
              onPublish={(jobId) => void runAction(jobId, "publish")}
              onKeepOpen={(jobId) => void runAction(jobId, "keepOpen")}
              onClose={setPendingCloseJob}
            />
          ) : null}

          {!isLoading && result && result.pagination.lastPage > 1 ? (
            <nav
              aria-label={t("Employer job listing pages")}
              className="flex items-center justify-between border-t border-slate-200 px-5 py-4"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setIsLoading(true);
                  setPage((current) => Math.max(1, current - 1));
                }}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                {t("Previous")}
              </button>
              <span className="text-sm text-slate-600">
                {t("Page")} {result.pagination.currentPage} {t("of")} {result.pagination.lastPage}
              </span>
              <button
                type="button"
                disabled={page >= result.pagination.lastPage}
                onClick={() => {
                  setIsLoading(true);
                  setPage((current) => current + 1);
                }}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                {t("Next")}
              </button>
            </nav>
          ) : null}
        </section>
      </div>

      <ConfirmActionDialog
        isOpen={pendingCloseJob !== null}
        title={t("Close job listing?")}
        description={
          pendingCloseJob
            ? `Close "${pendingCloseJob.title}"? Once closed, it cannot be edited or republished.`
            : "Once closed, this job listing cannot be edited or republished."
        }
        confirmLabel={t("Close job listing")}
        onCancel={() => setPendingCloseJob(null)}
        onConfirm={async () => {
          const targetJob = pendingCloseJob;
          setPendingCloseJob(null);
          if (targetJob) {
            await runAction(targetJob.id, "close");
          }
        }}
      />
    </main>
  );
}
