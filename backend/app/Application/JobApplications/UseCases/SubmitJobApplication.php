<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Application\JobApplications\DTOs\SubmitJobApplicationData;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Repositories\JobApplicationDraftRepository;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobListings\Repositories\JobListingRepository;
use DomainException;
use Throwable;

final readonly class SubmitJobApplication
{
    public function __construct(
        private JobApplicationRepository $applications,
        private JobApplicationDraftRepository $drafts,
        private JobListingRepository $jobListings,
        private ResumeStorage $resumeStorage,
        private ManageSavedResumes $savedResumes,
        private JobApplicationNotifier $notifier,
    ) {}

    public function execute(SubmitJobApplicationData $data): JobApplication
    {
        $this->jobListings->findPublishedById($data->jobListingId) ?? throw new JobListingNotFound;

        if ($this->applications->existsForApplicantAndJob($data->applicantId, $data->jobListingId)) {
            throw new DomainException('You have already applied to this job listing.');
        }

        $resume = match (true) {
            $data->savedResumeId !== null => $this->savedResumes->copy($data->applicantId, $data->savedResumeId),
            $data->resume !== null => $this->resumeStorage->store($data->applicantId, $data->resume),
            default => null,
        };

        try {
            [$application, $unusedDraftResume] = $this->jobListings->withLock($data->jobListingId, function () use ($data, $resume): array {
                $listing = $this->jobListings->findPublishedById($data->jobListingId) ?? throw new JobListingNotFound;
                $responses = $listing->screening()->snapshot($data->screening?->version, $data->screening?->answers ?? [], requireComplete: true);
                $draft = $this->drafts->find($data->jobListingId, $data->applicantId);
                $attachment = $resume;
                if ($data->draftResumeRevision !== null) {
                    $attachment = $draft?->resume;
                    if ($draft?->revision !== $data->draftResumeRevision || $attachment === null || ! $this->resumeStorage->exists($attachment)) {
                        throw new DomainException('The saved resume has changed or is unavailable. Reopen the draft before submitting.');
                    }
                }

                $application = $this->applications->create(
                    jobListingId: $data->jobListingId,
                    applicantId: $data->applicantId,
                    coverLetter: $data->coverLetter,
                    resume: $attachment,
                    careerProfile: $data->careerProfile,
                    screeningResponses: $responses,
                    source: $data->source,
                );
                $this->drafts->delete($data->jobListingId, $data->applicantId);
                $unused = $draft?->resume?->path === $attachment?->path ? null : $draft?->resume;

                return [$application, $unused];
            });
        } catch (Throwable $exception) {
            if ($resume !== null) {
                $this->resumeStorage->delete($resume->path);
            }

            throw $exception;
        }

        if ($unusedDraftResume !== null) {
            $this->resumeStorage->delete($unusedDraftResume->path);
        }
        $this->notifier->notifyEmployerOfNewApplication($application);

        return $application;
    }
}
