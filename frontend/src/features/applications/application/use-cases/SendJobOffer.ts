import type { JobApplicationRepository } from "@/features/applications/application/ports/JobApplicationRepository";
import type { JobApplication } from "@/features/applications/domain/entities/JobApplication";

export class SendJobOffer {
  constructor(private readonly applications: JobApplicationRepository) {}

  async execute(applicationId: number, terms: string, expiresAt?: string): Promise<JobApplication> {
    if (!Number.isInteger(applicationId) || applicationId < 1) {
      throw new Error("Invalid job application identifier.");
    }

    return this.applications.sendOffer(applicationId, terms.trim(), expiresAt);
  }
}
