import type { InterviewRescheduleProposalInput } from "@/features/interviews/application/dto/InterviewInput";
import type { InterviewRepository } from "@/features/interviews/application/ports/InterviewRepository";

export class ProposeInterviewReschedule {
  constructor(private readonly repository: InterviewRepository) {}
  execute(interviewId: number, input: InterviewRescheduleProposalInput) {
    if (interviewId < 1) throw new Error("Invalid interview identifier.");
    return this.repository.proposeReschedule(interviewId, input);
  }
}
