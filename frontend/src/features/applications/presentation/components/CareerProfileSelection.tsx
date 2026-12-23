import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";
import type { CareerProfile } from "@/features/applications/domain/entities/CareerProfile";

interface CareerProfileSelectionProps {
  language?: JobSearchLanguage;
  profile: CareerProfile;
  selected: CareerProfile;
  onChange: (selection: CareerProfile) => void;
}

export function CareerProfileSelection({ language = "en", profile, selected, onChange }: CareerProfileSelectionProps) {
  const choiceClass = "mt-2 flex items-start gap-2 text-sm text-slate-800";
  const checkboxClass = "mt-0.5 accent-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

  return (
    <fieldset className="rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-bold">{jobSearchText(language, "Attach career information")}</legend>
      <p className="text-xs text-slate-600">{jobSearchText(language, "Choose the information you want to share with this employer.")}</p>
      {profile.skills.length > 0 || selected.skills.length > 0 ? (
        <label className={choiceClass}>
          <input type="checkbox" className={checkboxClass} checked={selected.skills.length > 0} onChange={(event) => onChange({ ...selected, skills: event.target.checked ? profile.skills : [] })} />
          {jobSearchText(language, "Share skills")}
        </label>
      ) : null}
      {profile.experience || selected.experience ? (
        <label className={choiceClass}>
          <input type="checkbox" className={checkboxClass} checked={selected.experience !== null} onChange={(event) => onChange({ ...selected, experience: event.target.checked ? profile.experience : null })} />
          {jobSearchText(language, "Share experience")}
        </label>
      ) : null}
      {profile.portfolioUrl || selected.portfolioUrl ? (
        <label className={choiceClass}>
          <input type="checkbox" className={checkboxClass} checked={selected.portfolioUrl !== null} onChange={(event) => onChange({ ...selected, portfolioUrl: event.target.checked ? profile.portfolioUrl : null })} />
          {jobSearchText(language, "Share portfolio link")}
        </label>
      ) : null}
    </fieldset>
  );
}
