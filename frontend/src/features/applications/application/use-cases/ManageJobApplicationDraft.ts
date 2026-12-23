import type { SaveJobApplicationDraftInput } from "@/features/applications/application/dto/JobApplicationInput";
import type { JobApplicationRepository } from "@/features/applications/application/ports/JobApplicationRepository";

export class ManageJobApplicationDraft {
  constructor(private readonly applications: JobApplicationRepository) {}

  get(listingId: number) {
    return this.applications.getDraft(listingId);
  }

  save(listingId: number, input: SaveJobApplicationDraftInput) {
    return this.applications.saveDraft(listingId, input);
  }

  discard(listingId: number, expectedRevision?: string) {
    return this.applications.discardDraft(listingId, expectedRevision);
  }
}
