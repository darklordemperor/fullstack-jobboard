import type { EmployerEmploymentType } from "@/features/employer/domain/entities/EmployerJobListing";
import type { ScreeningQuestion } from "@/features/jobs/domain/entities/ScreeningQuestion";

export interface EmployerJobInput {
  title: string;
  description: string;
  location: string;
  employmentType: EmployerEmploymentType;
  workMode?: "onsite" | "hybrid" | "remote" | null;
  category: string;
  salaryMinimum: number;
  salaryMaximum: number;
  hiringTarget?: number | null;
  applicationDeadline?: string | null;
  screeningQuestions?: ScreeningQuestion[];
}

export interface UpdateEmployerJobInput extends EmployerJobInput {
  submitForReview?: boolean;
}

export interface EmployerJobListFilters {
  status?: "draft" | "published" | "closed";
  search?: string;
  page: number;
  perPage: number;
}
