import type { JobApplicationRepository } from "@/features/applications/application/ports/JobApplicationRepository";
import type { HiringReportDates } from "@/features/applications/domain/entities/JobHiringFunnel";

export class GetJobHiringFunnel {
  constructor(private readonly applications: JobApplicationRepository) {}

  execute(listingId: number, dates: HiringReportDates) {
    return this.applications.hiringFunnel(listingId, dates);
  }
}
