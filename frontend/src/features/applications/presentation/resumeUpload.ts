import type { ResumeUploadInput } from "@/features/applications/application/dto/JobApplicationInput";

export function validateResumeFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf") || (file.type && file.type !== "application/pdf")) {
    return "Resume must be a PDF file.";
  }
  return file.size > 5 * 1024 * 1024 ? "Resume cannot exceed 5 MB." : null;
}

export async function toResumeUpload(file: File): Promise<ResumeUploadInput> {
  return { fileName: file.name, mimeType: file.type || "application/pdf", size: file.size, bytes: await file.arrayBuffer() };
}
