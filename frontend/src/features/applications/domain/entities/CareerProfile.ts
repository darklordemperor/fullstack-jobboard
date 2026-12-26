import type { ResumeSections } from "./OnlineResume";

type SectionName = Exclude<keyof ResumeSections, "personal">;

export interface CareerProfile {
  skills: string[];
  experience: string | null;
  portfolioUrl: string | null;
  /** Sections of the online resume. Requests send only their names. */
  resume?: ResumeSections;
}

export const emptyCareerProfile: CareerProfile = {
  skills: [],
  experience: null,
  portfolioUrl: null,
};

/** What a jobseeker can tick on an application. */
export const careerChoices: { label: string; sections: SectionName[]; field?: "skills" | "experience" | "portfolioUrl" }[] = [
  { label: "Share skills", sections: ["skills"], field: "skills" },
  { label: "Share experience", sections: ["about", "work"], field: "experience" },
  { label: "Share education", sections: ["education"] },
  { label: "Share languages and test scores", sections: ["languages", "tests"] },
  { label: "Share certificates, activities, training and awards", sections: ["extras"] },
  { label: "Share portfolio link", sections: [], field: "portfolioUrl" },
  { label: "Share phone number and LINE ID", sections: ["contact"] },
  { label: "Share desired job and expected salary", sections: ["desiredJob"] },
];
type CareerChoice = (typeof careerChoices)[number];

export function hasCareerInformation(profile: CareerProfile): boolean {
  return careerChoices.some((choice) => includesChoice(profile, choice));
}

export function includesChoice(profile: CareerProfile, { sections, field }: CareerChoice): boolean {
  return Boolean(field && profile[field]?.length) || sections.some((section) => profile.resume?.[section]);
}

export function withChoice(selected: CareerProfile, profile: CareerProfile, { sections, field }: CareerChoice, included: boolean): CareerProfile {
  const source = included ? profile : emptyCareerProfile;
  const next: CareerProfile = { ...selected, ...(field && { [field]: source[field] }) };
  const chosen = sections.map((section) => [section, source.resume?.[section]] as const).filter(([, content]) => content);
  const kept = Object.entries(selected.resume ?? {}).filter(([section]) => !sections.includes(section as SectionName));
  next.resume = chosen.length + kept.length > 0 ? Object.fromEntries([...kept, ...chosen]) : undefined;
  return next;
}

export function sectionNames(profile: CareerProfile): SectionName[] {
  return careerChoices.flatMap(({ sections }) => sections).filter((section) => profile.resume?.[section]);
}

/** Two selections are the same when they include the same things, in whatever order the server returned them. */
export function careerSelectionKey(profile: CareerProfile): string {
  return JSON.stringify([profile.skills, profile.experience, profile.portfolioUrl, sectionNames(profile)]);
}

/** Sections are sent as they are saved now, so the review shows them from the saved profile too. */
export function withCurrentSections(selected: CareerProfile, profile: CareerProfile): CareerProfile {
  if (!selected.resume || !profile.resume) return selected;
  return { ...selected, resume: Object.fromEntries(sectionNames(selected).map((section) => [section, profile.resume?.[section]])) };
}
