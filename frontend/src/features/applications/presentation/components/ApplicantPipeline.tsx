"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText, useJobBoardDateFormat } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useEffect, useState, type FormEvent } from "react";
import { applicationAssignments, listEmployerJobApplications } from "@/features/applications/composition/applicationDependencies";
import type { EmployerManagedJobApplicationStatus, JobApplication, JobApplicationPage, JobApplicationStatus } from "@/features/applications/domain/entities/JobApplication";
import { applicationStatusLabels } from "@/features/applications/presentation/applicationHistoryNavigation";
import { employerApplicationTransitions } from "@/features/applications/presentation/employerApplicationTransitions";

const pipelineStages: JobApplicationStatus[] = ["submitted", "reviewing", "shortlisted", "hired", "rejected", "withdrawn"];
const buttonClass = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50";
type Assignee = { id: number; name: string };

interface ApplicantPipelineProps {
  listingId: number;
  search: string;
  selectedStage?: JobApplicationStatus;
  revision: number;
  updatingId: number | null;
  onMove: (id: number, stage: EmployerManagedJobApplicationStatus) => Promise<boolean>;
}

function stageHeadingId(status: JobApplicationStatus) {
  return `applicant-pipeline-${status}`;
}

export function ApplicantPipeline({ listingId, search, selectedStage, revision, updatingId, onMove }: ApplicantPipelineProps) {
  const t = useJobBoardText();
  const [notice, setNotice] = useState("");
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [assigneeError, setAssigneeError] = useState(false);
  const [assigneeAttempt, setAssigneeAttempt] = useState(0);
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [assignmentRevision, setAssignmentRevision] = useState(0);
  const stages = selectedStage ? [selectedStage] : pipelineStages;
  const [selected, setSelected] = useState<number[]>([]);
  const [comparison, setComparison] = useState<{id: number; name: string; experience: string | null; answers: {prompt: string; answer: string | null}[]; outcomes: string[]; feedback: {reviewer:string;score:number;reason:string}[]}[]>([]);
  const [comparing, setComparing] = useState(false);
  async function compare() {
    setComparing(true);
    try {
      const response = await apiClient.get<{data: typeof comparison}>(`/api/v1/employer/job-listings/${listingId}/comparison`, {params: { ids: selected }});
      setComparison(response.data.data);
    } catch { setNotice("The selected candidates could not be compared."); }
    finally { setComparing(false); }
  }

  useEffect(() => {
    let current = true;
    applicationAssignments.list().then((items) => {
      if (current) setAssignees(items);
    }).catch(() => {
      if (current) setAssigneeError(true);
    });
    return () => { current = false; };
  }, [listingId, assigneeAttempt]);

  function assigned(application: JobApplication, id: number | null) {
    setNotice(id ? t("Assignment saved for {name}.").replace("{name}", () => application.applicant.name) : t("Assignment cleared for {name}.").replace("{name}", () => application.applicant.name));
    if (assignedToMe) setAssignmentRevision((value) => value + 1);
  }

  async function move(application: JobApplication, nextStage: EmployerManagedJobApplicationStatus) {
    setNotice("");
    if (await onMove(application.id, nextStage)) {
      setNotice(t("{name} moved to {stage}.").replace("{stage}", t(applicationStatusLabels[nextStage])).replace("{name}", () => application.applicant.name));
      requestAnimationFrame(() => document.getElementById(stageHeadingId(selectedStage ?? nextStage))?.focus());
    }
  }

  return (
    <div className="mt-6 space-y-2">
      <button type="button" className={buttonClass} disabled={comparing || selected.length < 2} onClick={compare}>{t("Compare candidates (")}{selected.length}/3)</button>
      {comparison.length > 0 && <section aria-label={t("Candidate comparison")} className="flex gap-3 overflow-x-auto">{comparison.map(row => <article className="min-w-48 flex-1 rounded border p-3" key={row.id}>
        <h3 className="font-bold">{row.name}</h3><p>{t("Experience ·")} {row.experience ?? "Not provided"}</p>
        {row.answers.map((item, index) => <p key={index}>{item.prompt} · {item.answer ?? "Unanswered"}</p>)}
        <p>{t("Interviews ·")} {row.outcomes.join(", ") || "None"}</p>
        {row.feedback.map((entry, i) => <p key={i}>{entry.reviewer} · {entry.score}/5 · {entry.reason}</p>)}
      </article>)}</section>}
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={assignedToMe} onChange={(event) => setAssignedToMe(event.target.checked)} />
        {t("My assignments")}
      </label>
      {assigneeError && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-rose-800">{t("Recruiters could not be loaded.")}</p>
          <button type="button" className={buttonClass} onClick={() => {
            setAssigneeError(false);
            setAssigneeAttempt((value) => value + 1);
          }}>{t("Try again")}</button>
        </div>
      )}
      <p role="status" className={notice ? "text-sm font-semibold text-emerald-800" : "sr-only"}>{t(notice)}</p>
      <section aria-label={t("Hiring pipeline")} tabIndex={0} className="grid auto-cols-[minmax(16rem,1fr)] grid-flow-col items-start gap-4 overflow-x-auto rounded-lg pb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
        {stages.map((stage) => (
          <section key={stage} aria-labelledby={stageHeadingId(stage)} className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h2 tabIndex={-1} id={stageHeadingId(stage)} className="text-base font-bold focus-visible:outline-2 focus-visible:outline-emerald-700">
              {t(applicationStatusLabels[stage])}
            </h2>
            <StageApplicants
              key={`${listingId}:${search}:${revision}:${assignedToMe}:${assignmentRevision}`}
              listingId={listingId} search={search} stage={stage} updatingId={updatingId} onMove={move}
              assignedToMe={assignedToMe} assignees={assignees} onAssigned={assigned}
              selected={selected} comparing={comparing} toggle={id => {
                setComparison([]);
                setSelected(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id].slice(0, 3));
              }}
            />
          </section>
        ))}
      </section>
    </div>
  );
}

interface StageApplicantsProps {
  selected: number[];
  comparing: boolean;
  toggle: (id: number) => void;
  assignedToMe: boolean;
  assignees: Assignee[];
  onAssigned: (application: JobApplication, id: number | null) => void;
  listingId: number;
  search: string;
  stage: JobApplicationStatus;
  updatingId: number | null;
  onMove: (application: JobApplication, status: EmployerManagedJobApplicationStatus) => Promise<void>;
}

function StageApplicants({ listingId, search, stage, updatingId, onMove, assignedToMe, assignees, onAssigned, selected, comparing, toggle }: StageApplicantsProps) {
  const dateFormat = useJobBoardDateFormat();
  const t = useJobBoardText();
  const [result, setResult] = useState<JobApplicationPage | null>(null);
  const [failure, setFailure] = useState<"initial" | "more" | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    listEmployerJobApplications.execute(listingId, { status: stage, search: search || undefined, assignedToMe, page: 1, perPage: 6 })
      .then((data) => { if (active) setResult(data); })
      .catch(() => { if (active) setFailure("initial"); });
    return () => { active = false; };
  }, [attempt, listingId, search, stage, assignedToMe]);

  async function showMore(next: number) {
    setFailure(null);
    setLoadingMore(true);
    try {
      const data = await listEmployerJobApplications.execute(listingId, { status: stage, search: search || undefined, assignedToMe, page: next, perPage: 6 });
      setResult((current) => ({
        ...data,
        items: Array.from(new Map([...(current?.items ?? []), ...data.items].map((item) => [item.id, item])).values()),
      }));
    } catch {
      setFailure("more");
    } finally {
      setLoadingMore(false);
    }
  }

  if (failure === "initial") {
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-rose-800">{t("Applicants could not be loaded.")}</p>
        <button type="button" className={buttonClass} onClick={() => { setFailure(null); setAttempt((count) => count + 1); }}>{t("Try again")}</button>
      </div>
    );
  }
  if (!result) return <LoadingSkeleton label={t("Loading applicants…")} shape="cards" />;
  if (result.items.length === 0) return <p className="text-sm text-slate-600">{t("No matching applicants.")}</p>;

  return (
    <>
      <p className="text-xs text-slate-600">{result.items.length} {t("of")} {result.pagination.total} {t("applicants")}</p>
      <ul className="space-y-3">
        {result.items.map((application) => (
          <li key={application.id} className="space-y-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
            <label><input type="checkbox" checked={selected.includes(application.id)} disabled={comparing || (selected.length >= 3 && !selected.includes(application.id))} onChange={() => toggle(application.id)} /> {t("Compare")} {application.applicant.name}</label>
            <div>
              <Link href={`/employer/applications/${application.id}`} className="font-bold text-emerald-800 underline underline-offset-2 [overflow-wrap:anywhere]">
                {application.applicant.name}
              </Link>
              <p className="mt-1 text-xs text-slate-600">{t("Applied")} <time dateTime={application.appliedAt}>{dateFormat.format(new Date(application.appliedAt))}</time></p>
            </div>
            {assignees.length > 0 && <AssignRecruiter application={application} assignees={assignees} onAssigned={onAssigned} />}
            {employerApplicationTransitions[application.status].length > 0 ? (
              <MoveApplicant application={application} disabled={updatingId !== null} onMove={onMove} />
            ) : null}
          </li>
        ))}
      </ul>
      {failure === "more" ? <p role="alert" className="text-sm text-rose-800">{t("More applicants could not be loaded. Try again.")}</p> : null}
      {result.pagination.currentPage < result.pagination.lastPage ? (
        <button type="button" disabled={loadingMore} className={buttonClass} onClick={() => void showMore(result.pagination.currentPage + 1)}>
          {loadingMore ? t("Loading…") : t("Show more")}
        </button>
      ) : null}
    </>
  );
}

function AssignRecruiter({ application, assignees, onAssigned }: {
  application: JobApplication;
  assignees: Assignee[];
  onAssigned: StageApplicantsProps["onAssigned"];
}) {
  const t = useJobBoardText();
  const [selection, setSelection] = useState(application.assignedRecruiterId?.toString() ?? "");
  const [saved, setSaved] = useState(selection);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const active = assignees.some((assignee) => String(assignee.id) === selection);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = selection ? Number(selection) : null;
    setSaving(true);
    setError(false);
    try {
      await applicationAssignments.assign(application.id, id);
      setSaved(selection);
      onAssigned(application, id);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <label className="grid gap-1 text-xs font-semibold">
        { t("Recruiter for {name}").replace("{name}", () => application.applicant.name) }
        <select className={buttonClass} value={selection} disabled={saving} onChange={(event) => setSelection(event.target.value)}>
          <option value="">{t("Unassigned")}</option>
          {selection && !active && <option value={selection} disabled>{t("Unavailable recruiter")}</option>}
          {assignees.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.name}</option>)}
        </select>
      </label>
      <button type="submit" className={buttonClass} disabled={saving || selection === saved}>
        {saving ? t("Saving…") : t("Save assignment")}
      </button>
      {error && <p role="alert" className="text-xs text-rose-800">{t("Assignment could not be saved.")}</p>}
    </form>
  );
}

function MoveApplicant({ application, disabled, onMove }: {
  application: JobApplication;
  disabled: boolean;
  onMove: StageApplicantsProps["onMove"];
}) {
  const t = useJobBoardText();
  const [destination, setDestination] = useState<EmployerManagedJobApplicationStatus | "">("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (destination) void onMove(application, destination);
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      <select
        value={destination}
        disabled={disabled}
        aria-label={t("Move {name} to stage").replace("{name}", () => application.applicant.name)}
        onChange={(event) => setDestination(event.target.value as EmployerManagedJobApplicationStatus | "")}
        className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-2 focus-visible:outline-2 focus-visible:outline-emerald-700"
      >
        <option value="">{t("Select stage")}</option>
        {employerApplicationTransitions[application.status].map((stage) => <option key={stage} value={stage}>{t(applicationStatusLabels[stage])}</option>)}
      </select>
      <button type="submit" disabled={!destination || disabled} className={buttonClass}>{t("Move")}</button>
    </form>
  );
}
