import type { InterviewRescheduleDecision } from "@/features/interviews/application/dto/InterviewInput";
import type { InterviewRepository } from "@/features/interviews/application/ports/InterviewRepository";

export class ResolveInterviewReschedule {
  constructor(private readonly repository: InterviewRepository) {}
  execute(interviewId: number, requestId: string, decision: InterviewRescheduleDecision) {
    if (interviewId < 1 || !/^[a-f0-9]{32}$/.test(requestId)) {
      throw new Error("Invalid reschedule request identifier.");
    }
    return this.repository.resolveReschedule(interviewId, requestId, decision);
  }
}
