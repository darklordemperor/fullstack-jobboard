"use client";

import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import { useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { JobSearchFilters } from "@/features/jobs/application/use-cases/SearchJobs";
import { publicationWindows, type EmploymentType } from "@/features/jobs/domain/entities/JobListing";
import { employmentTypeLabels } from "@/features/jobs/presentation/jobListingPresentation";

/** Filters kept in the page. */
export interface EditableJobFilters {
  keyword: string;
  location: string;
  category: string;
  employmentTypes: EmploymentType[];
  salaryCap?: number;
  salaryFloor?: number;
}

/** Filters kept in the address, so that a search can be shared. */
export type JobSearchOption = "workMode" | "closingWithinDays" | "sort" | "postedWithinDays";

interface JobBrowseFilterFieldsProps {
  filters: EditableJobFilters;
  options: Pick<JobSearchFilters, "workMode" | "closingWithinDays" | "postedWithinDays">;
  locations: string[];
  categories: string[];
  typeOptions: EmploymentType[];
  onChange: (change: Partial<EditableJobFilters>) => void;
  onOptionChange: (option: JobSearchOption, value: string) => void;
}

export function JobBrowseFilterFields({ filters, options, locations, categories, typeOptions, onChange, onOptionChange }: JobBrowseFilterFieldsProps) {
  const language = useJobSearchLanguage();
  const { keyword, location, category, employmentTypes, salaryCap, salaryFloor } = filters;
  const { workMode, closingWithinDays, postedWithinDays } = options;

  function toggleEmploymentType(employmentType: EmploymentType): void {
    onChange({
      employmentTypes: employmentTypes.includes(employmentType)
        ? employmentTypes.filter((currentType) => currentType !== employmentType)
        : [...employmentTypes, employmentType],
    });
  }

  return (
    <div className="space-y-5">
      <label className="block">
        <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Search")}</span>
        <input
          value={keyword}
          maxLength={100}
          onChange={(event) => {
            onChange({ keyword: event.target.value });
          }}
          placeholder={jobSearchText(language, "Job title, keyword, employer")}
          className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
          type="search"
        />
      </label>

      <label className="block">
        <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Date posted")}</span>
        <select
          value={postedWithinDays ?? ""}
          onChange={(event) => onOptionChange("postedWithinDays", event.target.value)}
          className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-4 focus:ring-emerald-100"
        >
          <option value="">{jobSearchText(language, "Any time")}</option>
          {publicationWindows.map((days) => <option key={days} value={days}>{jobSearchText(language, `Last ${days} days`)}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Application deadline")}</span>
        <select
          value={closingWithinDays ?? ""}
          onChange={(event) => onOptionChange("closingWithinDays", event.target.value)}
          className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-4 focus:ring-emerald-100"
        >
          <option value="">{jobSearchText(language, "Any time")}</option>
          {([3, 7, 14] as const).map((days) => <option key={days} value={days}>{jobSearchText(language, `Next ${days} days`)}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Work mode")}</span>
        <select
          value={workMode ?? ""}
          onChange={(event) => onOptionChange("workMode", event.target.value)}
          className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-4 focus:ring-emerald-100"
        >
          <option value="">{jobSearchText(language, "Any work mode")}</option>
          <option value="onsite">{jobSearchText(language, "On-site")}</option>
          <option value="hybrid">{jobSearchText(language, "Hybrid")}</option>
          <option value="remote">{jobSearchText(language, "Remote")}</option>
        </select>
      </label>

      <label className="block">
        <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Location")}</span>
        <select
          value={location}
          onChange={(event) => {
            onChange({ location: event.target.value });
          }}
          className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
        >
          <option value="">{jobSearchText(language, "All locations")}</option>
          {location && !locations.includes(location) ? <option value={location}>{location}</option> : null}
          {locations.map((locationOption) => (
            <option key={locationOption} value={locationOption}>
              {locationOption}
            </option>
          ))}
        </select>
      </label>

      <fieldset>
        <legend className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Job type")}</legend>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {typeOptions.map((employmentType) => (
            <label
              key={employmentType}
              className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700"
            >
              <input
                checked={employmentTypes.includes(employmentType)}
                onChange={() => toggleEmploymentType(employmentType)}
                type="checkbox"
                className="size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              {jobSearchText(language, employmentTypeLabels[employmentType])}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Maximum starting salary")}</span>
        <input
          value={salaryCap ?? ""}
          onChange={(event) => {
            onChange({ salaryCap: event.target.value === "" ? undefined : Number(event.target.value) });
          }}
          min={0}
          max={10_000_000}
          type="number"
          placeholder={jobSearchText(language, "Any salary")}
          className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
        />
      </label>

      <label className="block">
        <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Desired minimum salary (THB / month)")}</span>
        <input value={salaryFloor ?? ""} type="number" min={0} max={10_000_000}
          className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
          onChange={(event) => {
            const value = event.target.valueAsNumber;
            onChange({ salaryFloor: Number.isInteger(value) && value >= 0 && value <= 10_000_000 ? value : undefined });
          }} />
      </label>

      <label className="block">
        <span className="text-sm font-semibold text-slate-800">{jobSearchText(language, "Category")}</span>
        <select
          value={category}
          onChange={(event) => {
            onChange({ category: event.target.value });
          }}
          className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
        >
          <option value="">{jobSearchText(language, "All categories")}</option>
          {category && !categories.includes(category) ? <option value={category}>{category}</option> : null}
          {categories.map((categoryOption) => (
            <option key={categoryOption} value={categoryOption}>
              {categoryOption}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
