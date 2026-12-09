import type { ResumeUploadInput } from "@/features/applications/application/dto/JobApplicationInput";
import type { SavedResumeRepository } from "@/features/applications/application/ports/SavedResumeRepository";

export class ManageSavedResumes {
  constructor(private readonly repository: SavedResumeRepository) {}

  list() {
    return this.repository.listSavedResumes();
  }

  upload(resume: ResumeUploadInput) {
    return this.repository.uploadSavedResume(resume);
  }

  remove(id: number) {
    return this.repository.deleteSavedResume(id);
  }

  downloadUrl(id: number) {
    return this.repository.savedResumeDownloadUrl(id);
  }
}
