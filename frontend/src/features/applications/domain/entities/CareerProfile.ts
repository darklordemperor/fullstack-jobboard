export interface CareerProfile {
  skills: string[];
  experience: string | null;
  portfolioUrl: string | null;
}

export const emptyCareerProfile: CareerProfile = {
  skills: [],
  experience: null,
  portfolioUrl: null,
};

export function hasCareerInformation(profile: CareerProfile): boolean {
  return profile.skills.length > 0 || profile.experience !== null || profile.portfolioUrl !== null;
}
