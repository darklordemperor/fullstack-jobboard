"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { duplicateEmployerJob, getEmployerJob } from "@/features/employer/composition/employerDependencies";
import type { EmployerJobListingDetails } from "@/features/employer/domain/entities/EmployerJobListing";
import { jobListingTemplates } from "@/features/employer/infrastructure/http/LaravelJobListingTemplates";
import { useRecruitingWorkspace } from "@/features/employer/presentation/hooks/useRecruitingWorkspace";
import { JobListingDetailsPanel } from "@/features/jobs/presentation/components/JobListingDetailsPanel";
import { RecruitingRounds } from "@/features/employer/presentation/components/RecruitingRounds";

export default function EmployerJobPreviewPage() {
  const { id } = useParams<{ id: string }>();
  return <EmployerJobPreview key={id} id={Number(id)} />;
}

function EmployerJobPreview({ id }: { id: number }) {
  const t = useJobBoardText();
  const router = useRouter();
  const workspace = useRecruitingWorkspace();
  const canManageListings = workspace?.manageListings ?? true;
  const canManageApplications = workspace?.manageApplications ?? true;
  const [listing, setListing] = useState<EmployerJobListingDetails | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [templateStatus, setTemplateStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  useEffect(() => {
    let active = true;
    getEmployerJob.execute(id).then((result) => {
      if (active) setListing(result);
    }).catch(() => {
      if (active) setLoadFailed(true);
    });
    return () => { active = false; };
  }, [id]);

  async function duplicate() {
    setDuplicating(true);
    setDuplicateError(null);
    try {
      const draft = await duplicateEmployerJob.execute(id);
      router.push(`/employer/jobs/${draft.id}/edit`);
    } catch (error) {
      setDuplicateError(error instanceof Error ? error.message : "The draft could not be created. Try again.");
      setDuplicating(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-5 py-8 text-slate-950 sm:px-8">
      <Link href="/employer/jobs" className="text-sm font-bold text-emerald-800 hover:underline">{t("← Back to job listings")}</Link>
      {!listing && !loadFailed ? <LoadingSkeleton label={t("Loading listing preview…")} shape="cards" count={1} className="mt-6" /> : null}
      {loadFailed ? <p role="alert" className="mt-6 rounded-lg bg-rose-50 p-4 text-rose-900">{t("This listing could not be opened. Check that it belongs to your workspace.")}</p> : null}
      {listing ? (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <p className="font-bold">{t("Candidate preview")}</p>
              <p className="text-sm text-slate-700">{t("Preview of your saved listing.")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canManageListings ? <Link href={`/employer/jobs/${id}/edit`} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold hover:bg-slate-100">
                {listing.status === "closed" ? t("Listing details") : t("Back to edit")}
              </Link> : null}
              {canManageListings && !listing.moderationHidden ? (
                <button type="button" onClick={() => void duplicate()} disabled={duplicating} className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
                  {duplicating ? t("Creating draft…") : t("Duplicate as draft")}
                </button>
              ) : null}
            </div>
          </div>
          {duplicateError ? <p className="mt-4 rounded-lg bg-rose-50 p-4 text-rose-900" role="alert">{duplicateError}</p> : null}
          {canManageListings && !listing.moderationHidden && (
            <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={async (event) => {
              event.preventDefault();
              const name = String(new FormData(event.currentTarget).get("templateName") ?? "").trim();
              if (!name) return;
              setTemplateStatus("saving");
              try {
                await jobListingTemplates.save(id, name);
                setTemplateStatus("saved");
              } catch {
                setTemplateStatus("failed");
              }
            }}>
              <label className="grid gap-1 text-sm font-semibold">
                {t("Template name")}
                <input name="templateName" required maxLength={100} className="min-h-11 rounded-md border border-slate-300 px-3" />
              </label>
              <button type="submit" disabled={templateStatus === "saving"} className="min-h-11 rounded-md border border-slate-300 px-3 text-sm font-bold disabled:opacity-60">
                {t("Save or replace template")}
              </button>
              {templateStatus === "saved" && <p role="status" className="text-sm text-emerald-800">{t("Job listing template saved.")}</p>}
              {templateStatus === "failed" && <p role="alert" className="text-sm text-rose-800">{t("The job listing template could not be saved.")}</p>}
            </form>
          )}
          <JobListingDetailsPanel jobListing={listing}>
            <h2 className="text-lg font-bold">{t("Apply for this role")}</h2>
            <button type="button" disabled className="mt-3 w-full rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white opacity-70">
              {t("Apply now")}
            </button>
          </JobListingDetailsPanel>
          {canManageApplications && <RecruitingRounds id={id} canStart={canManageListings && !listing.moderationHidden && (
            listing.status === "closed" || (listing.status === "published" && Boolean(listing.applicationDeadline && listing.applicationDeadline < new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }).format(new Date())))
          )} />}
        </>
      ) : null}
    </main>
  );
}
