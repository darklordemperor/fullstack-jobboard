"use client";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useState } from "react";
import { useRecruitingPanel } from "@/features/applications/presentation/hooks/useRecruitingPanel";

type Decision = {
  id: number;
  reportId: number;
  title: string;
  action: string;
  feedback: string | null;
  statement: string | null;
  outcome: string | null;
  resolution: string | null;
};
export function ModerationAppealsPanel({ admin }: { admin: boolean }) {
  const t = useJobBoardText();
  const [page, setPage] = useState(1);
  const path = admin
    ? "/api/v1/admin/moderation-appeals"
    : "/api/v1/employer/job-listings/appeals";
  const { data, busy, notice, submit } = useRecruitingPanel<{
    items: Decision[];
    lastPage: number;
  }>(path + "?page=" + page);
  return (
    <section className="recruiting-panel mx-auto max-w-3xl space-y-4 rounded-xl border bg-white p-5">
      <h1 className="text-2xl font-bold">{t("Moderation appeals")}</h1>
      {admin && <Link href="/admin/moderation-triage" className="text-sm font-semibold text-emerald-800 underline">{t("Moderation queue")}</Link>}
      {data?.items.length === 0 && (
        <p>
          {admin
            ? t("No appeals awaiting review.")
            : t("No decisions available for appeal.")}
        </p>
      )}
      {data?.items.map((d) => (
        <article className="space-y-2 border-t pt-3" key={d.id}>
          <h2 className="font-bold">
            {d.title} · {d.action}
          </h2>
          <p>{d.feedback}</p>
          {d.statement && <p>{t("Employer statement ·")} {d.statement}</p>}
          {d.outcome && (
            <p>
              {d.outcome} · {d.resolution}
            </p>
          )}
          {admin && (
            <Link
              className="underline"
              href={`/admin/listing-reports/${d.reportId}`}
            >
              {t("View report and decision history")}
            </Link>
          )}
          {!d.outcome && (admin || !d.statement) && (
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                void submit(
                  path + "/" + d.id,
                  admin
                    ? {
                        outcome: fields.get("outcome"),
                        reason: fields.get("message"),
                      }
                    : { statement: fields.get("message") },
                  admin ? "Decision saved." : "Appeal submitted.",
                );
              }}
            >
              {admin && (
                <label>
                  {t("Decision")}{" "}
                  <select name="outcome">
                    <option value="uphold">{t("Uphold decision")}</option>
                    <option value="reopen">
                      {t("Reopen report for review")}
                    </option>
                  </select>
                </label>
              )}
              <label>
                {admin ? t("Decision reason") : t("Statement for review")}{" "}
                <textarea
                  required
                  maxLength={admin ? 220 : 2000}
                  name="message"
                />
              </label>
              <button type="submit" disabled={busy}>
                {admin ? t("Resolve appeal") : t("Submit appeal")}
              </button>
            </form>
          )}
          {!admin && d.statement && !d.outcome && (
            <p>{t("Awaiting admin review")}</p>
          )}
        </article>
      ))}
      {data && (page > 1 || data.lastPage > 1) && (
        <div>
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            {t("Previous")}
          </button>{" "}
          <button
            disabled={page >= data.lastPage}
            onClick={() => setPage(page + 1)}
          >
            {t("Next")}
          </button>
        </div>
      )}
      <p role="status">{t(notice)}</p>
    </section>
  );
}
