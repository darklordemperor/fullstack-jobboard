import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";
import type { CareerProfile } from "@/features/applications/domain/entities/CareerProfile";

export function CareerProfileDetails({ language = "en", profile }: { language?: JobSearchLanguage; profile: CareerProfile }) {
  return (
    <dl className="space-y-3 text-sm">
      {profile.skills.length > 0 ? (
        <div>
          <dt className="font-semibold">{jobSearchText(language, "Skills")}</dt>
          <dd className="mt-1 break-words">{profile.skills.join(", ")}</dd>
        </div>
      ) : null}
      {profile.experience ? (
        <div>
          <dt className="font-semibold">{jobSearchText(language, "Experience")}</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words">{profile.experience}</dd>
        </div>
      ) : null}
      {profile.portfolioUrl ? (
        <div>
          <dt className="font-semibold">{jobSearchText(language, "Portfolio")}</dt>
          <dd className="mt-1">
            <a href={profile.portfolioUrl} rel="noopener noreferrer" className="break-all font-medium text-emerald-800 underline">{profile.portfolioUrl}</a>
          </dd>
        </div>
      ) : null}
    </dl>
  );
}
