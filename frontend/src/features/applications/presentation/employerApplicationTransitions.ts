import type { EmployerManagedJobApplicationStatus, JobApplicationStatus } from "@/features/applications/domain/entities/JobApplication";

export const employerApplicationTransitions: Record<JobApplicationStatus, EmployerManagedJobApplicationStatus[]> = {
  submitted: ["reviewing", "shortlisted", "rejected"],
  reviewing: ["shortlisted", "rejected"],
  shortlisted: ["rejected"],
  rejected: [],
  hired: [],
  withdrawn: [],
};
