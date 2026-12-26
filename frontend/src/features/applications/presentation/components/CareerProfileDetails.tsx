import type { CareerProfile } from "@/features/applications/domain/entities/CareerProfile";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { ResumeDetails } from "./resume/ResumeDetails";

/** Applications from before the resume had sections show the plain skills and experience instead. */
export function CareerProfileDetails({ profile }: { profile: CareerProfile }) {
  const t = useJobBoardText();
  const { skills, experience, portfolioUrl, resume = {} } = profile;
  return (
    <div className="space-y-4 text-sm">
      {skills.length > 0 && !resume.skills && (
        <section><h3 className="font-bold">{t("Skills")}</h3><p className="mt-1 break-words">{skills.join(", ")}</p></section>
      )}
      {experience && !resume.about && !resume.work && (
        <section><h3 className="font-bold">{t("Experience")}</h3><p className="mt-1 whitespace-pre-wrap break-words">{experience}</p></section>
      )}
      <ResumeDetails resume={resume} heading="h3" />
      {portfolioUrl && (
        <section><h3 className="font-bold">{t("Portfolio")}</h3><a href={portfolioUrl} rel="noopener noreferrer" className="mt-1 inline-block break-all font-medium text-emerald-800 underline">{portfolioUrl}</a></section>
      )}
    </div>
  );
}
