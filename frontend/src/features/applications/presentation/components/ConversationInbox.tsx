"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import Link from "next/link";
import { useEffect, useState } from "react";
import { applicationMessages } from "../../infrastructure/http/LaravelApplicationMessageRepository";
import { useRecruitingWorkspace } from "@/features/employer/presentation/hooks/useRecruitingWorkspace";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export function ConversationInbox({
  role,
}: {
  role: "employer" | "jobseeker";
}) {
  const t = useJobBoardText();
  const workspace = useRecruitingWorkspace();
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data?: Awaited<ReturnType<typeof applicationMessages.inbox>>;
  }>();
  const key = [role, workspace?.ownerId, page, unread, retry].join("/");
  useEffect(() => {
    let active = true;
    applicationMessages
      .inbox(page, unread)
      .then((data) => {
        if (active) setResult({ key, data });
      })
      .catch(() => {
        if (active) setResult({ key });
      });
    return () => {
      active = false;
    };
  }, [key, page, unread]);
  const data = result?.key === key ? result.data : undefined;
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-8">
      <section className="mx-auto max-w-3xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-slate-900">
        <h1 className="text-2xl font-bold">{t("Messages")}</h1>
        <label className="inline-flex min-h-10 items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={unread}
            onChange={(event) => {
              setUnread(event.target.checked);
              setPage(1);
            }}
          />{" "}
          {t("Unread only")}
        </label>
        {result?.key !== key && <LoadingSkeleton label={t("Loading messages…")} shape="rows" />}
        {result?.key === key && !data && (
          <button onClick={() => setRetry(retry + 1)}>{t("Retry")}</button>
        )}
        {data && !data.items.length && <p role="status" className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-slate-700">{t(unread ? "No unread messages." : "No messages yet.")}</p>}
        <ul className="divide-y">
          {data?.items.map((row) => (
            <li key={row.applicationId}>
              <Link
                className="block space-y-1 py-3"
                href={`/${role}/applications/${row.applicationId}#application-messages`}
              >
                <strong>
                  {row.jobTitle} · {row.participant}
                </strong>
                {row.unreadCount > 0 && (
                  <span>
                    {" "}
                    · {row.unreadCount} {t("Unread")}
                  </span>
                )}
                <p className="break-words">{row.preview}</p>
              </Link>
            </li>
          ))}
        </ul>
        {data && (page > 1 || data.lastPage > 1) && (
          <div className="flex gap-4">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>
              {t("Previous")}
            </button>
            <button
              disabled={page >= data.lastPage}
              onClick={() => setPage(page + 1)}
            >
              {t("Next")}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
