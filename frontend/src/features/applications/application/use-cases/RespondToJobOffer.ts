import type { JobOfferDecision } from "@/features/applications/application/dto/JobApplicationInput";
import type { JobApplicationRepository } from "@/features/applications/application/ports/JobApplicationRepository";
import type { JobApplication } from "@/features/applications/domain/entities/JobApplication";

export class RespondToJobOffer {
  constructor(private readonly applications: JobApplicationRepository) {}

  async execute(applicationId: number, offerId: string, decision: JobOfferDecision): Promise<JobApplication> {
    if (!Number.isInteger(applicationId) || applicationId < 1 || !/^[a-f0-9]{32}$/.test(offerId)) {
      throw new Error("Invalid job application or offer identifier.");
    }

    return this.applications.respondToOffer(applicationId, offerId, decision);
  }
}
