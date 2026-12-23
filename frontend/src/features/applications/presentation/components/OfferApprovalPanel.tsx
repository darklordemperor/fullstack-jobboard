"use client";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useRecruitingPanel } from "../hooks/useRecruitingPanel";
import { useRecruitingWorkspace } from "@/features/employer/presentation/hooks/useRecruitingWorkspace";

export function OfferApprovalPanel({
  applicationId,
  onChanged,
}: {
  applicationId: number;
  onChanged: () => void;
}) {
  const t = useJobBoardText();
  const path = `/api/v1/employer/applications/${applicationId}/approval`;
  const { data, notice, busy, submit } = useRecruitingPanel<{
    review: {
      id: number;
      terms: string;
      status: string;
      expiresAt: string | null;
      reason: string | null;
    } | null;
  }>(path);
  const workspace = useRecruitingWorkspace();
  const review = data?.review;
  return (
    <section className="recruiting-panel space-y-3 rounded-xl border bg-white p-5">
      <h2 className="font-bold">{t("Offer approval")}</h2>
      {review && (
        <div>
          <strong>{review.status}</strong>
          <p>{review.terms}</p>
          {review.expiresAt && <p>{t("Deadline ·")} {review.expiresAt} UTC</p>}
          <p>{review.reason}</p>
        </div>
      )}
      {data && review?.status !== "pending" && (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            void submit(
              path,
              {
                terms: fields.get("terms"),
                expiresAt: new Date(
                  String(fields.get("deadline")),
                ).toISOString(),
              },
              "Draft submitted.",
            );
          }}
        >
          <label>
            {t("Draft offer terms")}{" "}
            <textarea required maxLength={3000} name="terms" />
          </label>
          <label>
            {t("Draft deadline")}{" "}
            <input required type="datetime-local" name="deadline" />
          </label>
          <button type="submit" disabled={busy}>{t("Submit for approval")}</button>
        </form>
      )}
      {!workspace && review?.status === "pending" && (
        <>
          <button
            disabled={busy}
            onClick={async () => {
              if (
                await submit(
                  path + "/" + review.id,
                  { decision: "approve" },
                  "Offer sent.",
                )
              )
                onChanged();
            }}
          >
            {t("Approve and send")}
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(
                path + "/" + review.id,
                {
                  decision: "return",
                  reason: new FormData(e.currentTarget).get("reason"),
                },
                "Draft returned.",
              );
            }}
          >
            <label>
              {t("Return reason")} <input required name="reason" />
            </label>
            <button type="submit" disabled={busy}>{t("Return draft")}</button>
          </form>
        </>
      )}
      <p role="status">{t(notice)}</p>
    </section>
  );
}
