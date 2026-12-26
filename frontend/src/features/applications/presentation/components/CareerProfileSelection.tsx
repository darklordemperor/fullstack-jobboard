import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";
import { careerChoices, includesChoice, withChoice, type CareerProfile } from "@/features/applications/domain/entities/CareerProfile";

interface CareerProfileSelectionProps {
  language?: JobSearchLanguage;
  profile: CareerProfile;
  selected: CareerProfile;
  onChange: (selection: CareerProfile) => void;
}

export function CareerProfileSelection({ language = "en", profile, selected, onChange }: CareerProfileSelectionProps) {
  return (
    <fieldset className="rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-bold">{jobSearchText(language, "Attach career information")}</legend>
      <p className="text-xs text-slate-600">{jobSearchText(language, "Choose the information you want to share with this employer.")}</p>
      {careerChoices.filter((choice) => includesChoice(profile, choice) || includesChoice(selected, choice)).map((choice) => (
        <label key={choice.label} className="mt-2 flex items-start gap-2 text-sm text-slate-800">
          <input type="checkbox" className="mt-0.5 accent-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            checked={includesChoice(selected, choice)} onChange={(event) => onChange(withChoice(selected, profile, choice, event.target.checked))} />
          {jobSearchText(language, choice.label)}
        </label>
      ))}
    </fieldset>
  );
}
