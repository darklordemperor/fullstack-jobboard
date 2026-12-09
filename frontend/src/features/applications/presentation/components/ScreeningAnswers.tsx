import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";
import type { ScreeningResponse } from "@/features/jobs/domain/entities/ScreeningQuestion";

export function ScreeningAnswers({ language = "en", responses }: { language?: JobSearchLanguage; responses: ScreeningResponse[] }) {
  return (
    <dl className="space-y-3 text-sm">
      {responses.map((response, index) => (
        <div className="[overflow-wrap:anywhere]" key={index}>
          <dt className="font-semibold">{response.prompt}</dt>
          <dd className="mt-1 whitespace-pre-wrap text-slate-700">{response.answer ?? jobSearchText(language, "Skipped")}</dd>
        </div>
      ))}
    </dl>
  );
}
