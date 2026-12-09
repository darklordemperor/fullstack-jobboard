import type { JobListing, JobListingPagination } from "./JobListing";

export interface CompanyProfile {
  id: number;
  name: string;
  description: string;
  website: string | null;
  logoUrl: string | null;
}

export interface CompanyProfilePage {
  profile: CompanyProfile;
  jobs: JobListing[];
  pagination: JobListingPagination;
}
