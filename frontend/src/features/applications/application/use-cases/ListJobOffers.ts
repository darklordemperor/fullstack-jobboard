import type { JobApplicationRepository } from "@/features/applications/application/ports/JobApplicationRepository";
import type { JobOfferHistoryPage } from "@/features/applications/domain/entities/JobApplication";

export class ListJobOffers {
  constructor(private readonly applications: JobApplicationRepository) {}

  async execute(applicationId: number, page: number): Promise<JobOfferHistoryPage> {
    if (!Number.isInteger(applicationId) || applicationId < 1 || !Number.isInteger(page) || page < 1) {
      throw new Error("Invalid job application identifier or history page.");
    }

    return this.applications.listOffers(applicationId, page);
  }
}
