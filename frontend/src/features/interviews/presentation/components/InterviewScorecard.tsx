"use client";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import {RubricLibrary} from "./RubricLibrary";
import { useRef, useState } from "react";
import { useRecruitingPanel } from "@/features/applications/presentation/hooks/useRecruitingPanel";

type Answer = { score: number; reason: string };
type Rubric = {
  version: number | null;
  criteria: string[];
  average?: number|null;
  templates?: {id:number;title:string;criteria:string[]}[];
  cards: {
    revisions?: {at:string;answers:Answer[]}[];
    author: string;
    version: number;
    criteria: string[];
    answers: Answer[];
  }[];
};
export function InterviewRubricPreview({
  interviewId,
}: {
  interviewId: number;
}) {
  const [open, setOpen] = useState(false);
  const t = useJobBoardText();
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold text-emerald-800">
        {t("Position scorecard")}
      </summary>
      {open && (
        <InterviewScorecard interviewId={interviewId} canScore={false} />
      )}
    </details>
  );
}

export function InterviewScorecard({
  interviewId,
  canScore = true,
}: {
  interviewId: number;
  canScore?: boolean;
}) {
  const t = useJobBoardText();
  const criteriaInput=useRef<HTMLTextAreaElement>(null);
  const path = `/api/v1/employer/interviews/${interviewId}/scorecard`;
  const { data, busy, notice, submit } = useRecruitingPanel<Rubric>(path);
  return (
    <section className="recruiting-panel space-y-3 border-t pt-4">
      <h3 className="font-bold">{t("Position scorecard")}</h3>
      {data && (
        <>
          <RubricLibrary apply={value=>{if(criteriaInput.current)criteriaInput.current.value=value;}}/>
          <form
            key={data.version}
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const criteria = String(
                new FormData(e.currentTarget).get("criteria"),
              )
                .split("\n")
                .map((c) => c.trim())
                .filter(Boolean);
              void submit(path + "/rubric", { criteria }, "Rubric published.");
            }}
          >
            {data.average!=null && <p>{t("Current rubric average")} · {data.average}/5</p>}
            <label>{t("Reuse criteria")}
              <select className="mx-2 max-w-full border p-2" defaultValue="" onChange={e=>{
                const choice=data.templates?.find(x=>x.id===Number(e.target.value));
                const input=e.target.form?.elements.namedItem("criteria");
                if(choice && input instanceof HTMLTextAreaElement)input.value=choice.criteria.join("\n");
              }}>
                <option value="">{t("Choose a template")}</option>
                {data.templates?.map(template=><option key={template.id} value={template.id}>{template.title} · #{template.id}</option>)}
              </select>
            </label>
            <label>
              {t("Assessment criteria, one per line")}
              <textarea
                ref={criteriaInput} name="criteria"
                className="block w-full border"
                defaultValue={data.criteria.join("\n")}
                required
              />
            </label>
            <button type="submit" disabled={busy}>{t("Publish rubric version")}</button>
          </form>
          {canScore && data.version && (
            <form
              key={"score" + data.version}
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                void submit(
                  path,
                  {
                    version: data.version,
                    answers: data.criteria.map((_, i) => ({
                      score: Number(fields.get("score" + i)),
                      reason: fields.get("reason" + i),
                    })),
                  },
                  "Scores saved.",
                );
              }}
            >
              {data.criteria.map((c, i) => (
                <fieldset key={c}>
                  <legend>{c}</legend>
                  <label>
                    {t("Rating (1–5)")}{" "}
                    <input
                      name={"score" + i}
                      type="number"
                      required
                      min="1"
                      max="5"
                    />
                  </label>{" "}
                  <label>
                    {t("Rationale")}{" "}
                    <input name={"reason" + i} required maxLength={1000} />
                  </label>
                </fieldset>
              ))}
              <button type="submit" disabled={busy}>{t("Save criterion scores")}</button>
            </form>
          )}
          {data.cards.map((c, i) => (
            <div key={i}>
              <strong>
                {c.author} {t("· Version")} {c.version}
              </strong>
              {c.revisions?.map(revision=><details key={revision.at}>
                <summary>{t("Replaced on")} <time dateTime={revision.at}>{new Date(revision.at).toLocaleString()}</time></summary>
                {revision.answers.map((answer,k)=>{
                  const current=c.answers[k];
                  const delta=current.score-answer.score;
                  const edited=current.reason!==answer.reason;
                  return <div key={c.criteria[k]} className={delta||edited?"rounded bg-amber-50 p-2":"p-2"}>
                    <strong>{c.criteria[k]} · {answer.score}/5 → {current.score}/5 ({delta>0?"+":""}{delta})</strong>
                    <p>{t("Previous feedback")} · {answer.reason}</p>
                    {edited&&<p>{t("Current feedback")} · {current.reason}</p>}
                  </div>;
                })}
              </details>)}
              {c.criteria.map((criterion, j) => (
                <p key={criterion}>
                  {criterion} · {c.answers[j].score}/5 · {c.answers[j].reason}
                </p>
              ))}
            </div>
          ))}
        </>
      )}
      <p role="status">{t(notice)}</p>
    </section>
  );
}
