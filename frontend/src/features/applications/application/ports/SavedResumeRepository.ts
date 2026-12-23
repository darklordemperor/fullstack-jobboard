import type { ResumeUploadInput } from "@/features/applications/application/dto/JobApplicationInput";
import type { SavedResume } from "@/features/applications/domain/entities/SavedResume";

export interface SavedResumeRepository {
  listSavedResumes(): Promise<SavedResume[]>;
  uploadSavedResume(resume: ResumeUploadInput): Promise<SavedResume>;
  deleteSavedResume(id: number): Promise<void>;
  savedResumeDownloadUrl(id: number): string;
}
