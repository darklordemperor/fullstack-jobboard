import { CancelInterview } from "@/features/interviews/application/use-cases/CancelInterview";
import { CompleteInterview } from "@/features/interviews/application/use-cases/CompleteInterview";
import { MarkInterviewNoShow } from "@/features/interviews/application/use-cases/MarkInterviewNoShow";
import { ConfirmInterview } from "@/features/interviews/application/use-cases/ConfirmInterview";
import { DeclineInterview } from "@/features/interviews/application/use-cases/DeclineInterview";
import { ListCandidateInterviews } from "@/features/interviews/application/use-cases/ListCandidateInterviews";
import { ListEmployerInterviews } from "@/features/interviews/application/use-cases/ListEmployerInterviews";
import { RescheduleInterview } from "@/features/interviews/application/use-cases/RescheduleInterview";
import { ProposeInterviewReschedule } from "@/features/interviews/application/use-cases/ProposeInterviewReschedule";
import { ResolveInterviewReschedule } from "@/features/interviews/application/use-cases/ResolveInterviewReschedule";
import { ScheduleInterview } from "@/features/interviews/application/use-cases/ScheduleInterview";
import { LaravelInterviewRepository } from "@/features/interviews/infrastructure/http/LaravelInterviewRepository";

const repository = new LaravelInterviewRepository();

export const scheduleInterview = new ScheduleInterview(repository);
export const listEmployerInterviews = new ListEmployerInterviews(repository);
export const listCandidateInterviews = new ListCandidateInterviews(repository);
export const confirmInterview = new ConfirmInterview(repository);
export const declineInterview = new DeclineInterview(repository);
export const proposeInterviewReschedule = new ProposeInterviewReschedule(repository);
export const resolveInterviewReschedule = new ResolveInterviewReschedule(repository);
export const rescheduleInterview = new RescheduleInterview(repository);
export const cancelInterview = new CancelInterview(repository);
export const completeInterview = new CompleteInterview(repository);
export const markInterviewNoShow = new MarkInterviewNoShow(repository);
