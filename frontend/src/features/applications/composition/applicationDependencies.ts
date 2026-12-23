import { ListEmployerJobApplications } from "@/features/applications/application/use-cases/ListEmployerJobApplications";
import { GetJobApplicationDetail } from "@/features/applications/application/use-cases/GetJobApplicationDetail";
import { GetJobHiringFunnel } from "@/features/applications/application/use-cases/GetJobHiringFunnel";
import { GetResumeDownloadUrl } from "@/features/applications/application/use-cases/GetResumeDownloadUrl";
import { ListJobseekerApplications } from "@/features/applications/application/use-cases/ListJobseekerApplications";
import { ManageJobApplicationDraft } from "@/features/applications/application/use-cases/ManageJobApplicationDraft";
import { ManageSavedResumes } from "@/features/applications/application/use-cases/ManageSavedResumes";
import { RespondToJobOffer } from "@/features/applications/application/use-cases/RespondToJobOffer";
import { RevokeJobOffer } from "@/features/applications/application/use-cases/RevokeJobOffer";
import { ListJobOffers } from "@/features/applications/application/use-cases/ListJobOffers";
import { SendJobOffer } from "@/features/applications/application/use-cases/SendJobOffer";
import { SubmitJobApplication } from "@/features/applications/application/use-cases/SubmitJobApplication";
import { UpdateJobApplicationStatus } from "@/features/applications/application/use-cases/UpdateJobApplicationStatus";
import { WithdrawJobApplication } from "@/features/applications/application/use-cases/WithdrawJobApplication";
import { LaravelJobApplicationRepository } from "@/features/applications/infrastructure/http/LaravelJobApplicationRepository";
import { LaravelCareerProfileRepository } from "@/features/applications/infrastructure/http/LaravelCareerProfileRepository";
import { LaravelRecruiterNoteRepository } from "@/features/applications/infrastructure/http/LaravelRecruiterNoteRepository";
import type { HiringReportDates } from "@/features/applications/domain/entities/JobHiringFunnel";

const repository = new LaravelJobApplicationRepository();

export const getJobApplicationDetail = new GetJobApplicationDetail(repository);
export const getJobHiringFunnel = new GetJobHiringFunnel(repository);
export const getWorkspaceHiringFunnel = (dates: HiringReportDates) => repository.workspaceHiringFunnel(dates);

export const submitJobApplication = new SubmitJobApplication(repository);
export const manageJobApplicationDraft = new ManageJobApplicationDraft(repository);
export const manageSavedResumes = new ManageSavedResumes(repository);
export const careerProfiles = new LaravelCareerProfileRepository();
export const recruiterNotes = new LaravelRecruiterNoteRepository();
export const listEmployerJobApplications = new ListEmployerJobApplications(repository);
export const applicationAssignments = {
  list: () => repository.listAssignees(),
  assign: (applicationId: number, recruiterId: number | null) => repository.assignRecruiter(applicationId, recruiterId),
};
export const updateJobApplicationStatus = new UpdateJobApplicationStatus(repository);
export const listJobseekerApplications = new ListJobseekerApplications(repository);
export const withdrawJobApplication = new WithdrawJobApplication(repository);
export const getResumeDownloadUrl = new GetResumeDownloadUrl(repository);
export const sendJobOffer = new SendJobOffer(repository);
export const respondToJobOffer = new RespondToJobOffer(repository);
export const revokeJobOffer = new RevokeJobOffer(repository);
export const listJobOffers = new ListJobOffers(repository);
