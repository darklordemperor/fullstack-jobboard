"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import Link from "next/link";
import { useEffect, useState } from "react";
import { listJobseekerApplications } from "@/features/applications/composition/applicationDependencies";
import { listCandidateInterviews } from "@/features/interviews/composition/interviewDependencies";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { jobDateTimeFormatter } from "@/infrastructure/localization/jobSearchLanguage";

type CandidateAction = {
  href: string;
  title: string;
  label: "Respond to offer" | "Confirm interview";
  deadline: string | null;
};

async function collectActions(
  loadPage: (page: number) => Promise<{ actions: CandidateAction[]; lastPage: number }>,
  signal: AbortSignal,
): Promise<CandidateAction[]> {
  const actions: CandidateAction[] = [];
  for (let page = 1; !signal.aborted; page += 1) {
    const result = await loadPage(page);
    actions.push(...result.actions);
    if (page >= result.lastPage) break;
  }
  return actions;
}

export function CandidateActions({ revision }: { revision: number }) {
  const t = useJobBoardText();
  const formatter = jobDateTimeFormatter(useJobSearchLanguage());
  const [result, setResult] = useState<{ revision: number; actions: CandidateAction[] | null } | null>(null);
  const current = result?.revision === revision ? result : null;

  useEffect(() => {
    const request = new AbortController();
    const offers = collectActions(async (page) => {
      const response = await listJobseekerApplications.execute({ status: "shortlisted", page, perPage: 50 });
      const actions: CandidateAction[] = response.items.flatMap(({ id, jobListing, offer }) => {
        if (offer?.status !== "pending") return [];
        if (offer.expiresAt && Date.parse(offer.expiresAt) <= Date.now()) return [];
        return [{ href: `/jobseeker/applications/${id}`, title: jobListing.title, label: "Respond to offer", deadline: offer.expiresAt }];
      });
      return { actions, lastPage: response.pagination.lastPage };
    }, request.signal);
    const interviews = collectActions(async (page) => {
      const response = await listCandidateInterviews.execute({ status: "scheduled", page, perPage: 10 });
      const actions: CandidateAction[] = response.items.flatMap((interview) => interview.canCandidateRespond ? [{
        href: `/jobseeker/interviews?status=scheduled&page=${page}#interview-${interview.id}`,
        title: interview.jobListing.title,
        label: "Confirm interview",
        deadline: interview.scheduledAt,
      }] : []);
      return { actions, lastPage: response.pagination.lastPage };
    }, request.signal);

    void Promise.all([offers, interviews]).then((groups) => {
      const time = (action: CandidateAction) => action.deadline ? Date.parse(action.deadline) : Infinity;
      const actions = groups.flat().sort((a, b) => time(a) - time(b) || a.href.localeCompare(b.href));
      if (!request.signal.aborted) setResult({ revision, actions });
    }).catch(() => {
      if (!request.signal.aborted) setResult({ revision, actions: null });
    });
    return () => request.abort();
  }, [revision]);

  return (
    <section aria-labelledby="candidate-actions" className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
      <h2 id="candidate-actions" className="font-bold">{t("Action required")}</h2>
      {!current ? <LoadingSkeleton label={t("Loading pending actions…")} shape="rows" count={2} className="mt-2" /> : null}
      {current?.actions === null ? <p role="alert" className="mt-2 text-sm text-rose-800">{t("Pending actions could not be loaded.")}</p> : null}
      {current?.actions?.length === 0 ? <p className="mt-2 text-sm text-slate-600">{t("You have no pending actions.")}</p> : null}
      {current?.actions?.length ? (
        <ul className="mt-2 divide-y divide-slate-100">
          {current.actions.map(({ href, title, label, deadline }) => (
            <li key={href} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <Link href={href} className="font-semibold text-emerald-800 underline">{t(label)} · {title}</Link>
              {deadline && <time dateTime={deadline} className="text-slate-600">{formatter.format(new Date(deadline))}</time>}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
