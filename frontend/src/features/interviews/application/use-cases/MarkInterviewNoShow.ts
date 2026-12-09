import type { InterviewRepository } from "@/features/interviews/application/ports/InterviewRepository";

export class MarkInterviewNoShow {
  constructor(private readonly repository: InterviewRepository) {}

  execute(interviewId: number) {
    if (!Number.isInteger(interviewId) || interviewId < 1) {
      throw new Error("Invalid interview identifier.");
    }

    return this.repository.markNoShow(interviewId);
  }
}
