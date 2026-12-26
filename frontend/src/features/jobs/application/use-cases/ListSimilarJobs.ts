import type { JobRepository } from "@/features/jobs/application/ports/JobRepository";
import type { JobListing } from "@/features/jobs/domain/entities/JobListing";

export class ListSimilarJobs {
  constructor(private readonly jobs: JobRepository) {}

  /** An extra on the page, so a failure shows no jobs instead of an error. */
  execute(id: number): Promise<JobListing[]> {
    return this.jobs.listSimilar(id).catch(() => []);
  }
}
