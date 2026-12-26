import type { ScreeningQuestion } from "./ScreeningQuestion";

export type EmploymentType = "full_time" | "part_time" | "contract" | "remote" | "internship" | "temporary";
export type WorkMode = "onsite" | "hybrid" | "remote";
export type JobListingSort = "newest" | "closing_soon" | "salary_desc" | "relevance";
export const publicationWindows = [7, 30, 90] as const;
export type PublicationWindow = typeof publicationWindows[number];

export interface JobListing {
  id: number;
  title: string;
  employerName: string;
  companyLogoUrl?: string;
  location: string;
  employmentType: EmploymentType;
  workMode?: WorkMode | null;
  category: string;
  salary: {
    minimum: number;
    maximum: number;
    currency: string;
  };
  applicationDeadline?: string | null;
  publishedAt: string;
}

export interface JobListingDetails extends JobListing {
  description: string;
  company?: { id: number; name: string };
  screeningQuestions?: ScreeningQuestion[];
  screeningVersion?: string;
  applicationDeadline?: string | null;
  status: "published";
  createdAt: string;
  updatedAt: string;
}

export interface JobListingFacets {
  locations: string[];
  employmentTypes: EmploymentType[];
  categories: string[];
}

export interface JobListingPagination {
  currentPage: number;
  perPage: number;
  lastPage: number;
  total: number;
}

export interface JobSearchResult {
  items: JobListing[];
  pagination: JobListingPagination;
  facets: JobListingFacets;
  /** Set when the keyword as typed found nothing and another spelling did. */
  correctedKeyword?: string;
}
