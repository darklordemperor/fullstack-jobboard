import type { JobApplicationRepository } from "@/features/applications/application/ports/JobApplicationRepository";
import type { JobApplicationDetail } from "@/features/applications/domain/entities/JobApplication";

export class GetJobApplicationDetail {
  constructor(private readonly applications: JobApplicationRepository) {}

  async execute(applicationId: number, page: number, group?: string): Promise<JobApplicationDetail> {
    if (!Number.isSafeInteger(applicationId) || applicationId < 1 || !Number.isInteger(page) || page < 1) {
      throw new Error("Invalid application or timeline page.");
    }

    return group ? this.applications.getDetail(applicationId,page,group) : this.applications.getDetail(applicationId, page);
  }
}
