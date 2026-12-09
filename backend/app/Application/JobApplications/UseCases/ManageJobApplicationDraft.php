<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Application\JobApplications\DTOs\ResumeUploadData;
use App\Application\JobApplications\Exceptions\JobApplicationDraftConflict;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\JobApplications\Entities\JobApplicationDraft;
use App\Domain\JobApplications\Repositories\JobApplicationDraftRepository;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Domain\JobListings\ValueObjects\ScreeningSubmission;
use DomainException;
use Psr\Clock\ClockInterface;
use Throwable;

final readonly class ManageJobApplicationDraft
{
    public function __construct(
        private JobListingRepository $listings,
        private JobApplicationRepository $applications,
        private JobApplicationDraftRepository $drafts,
        private ResumeStorage $storage,
        private ManageSavedResumes $savedResumes,
        private ClockInterface $clock,
    ) {}

    public function find(int $listingId, int $applicantId): ?JobApplicationDraft
    {
        return $this->drafts->find($listingId, $applicantId);
    }

    public function save(
        int $listingId,
        int $applicantId,
        string $coverLetter,
        ?ResumeUploadData $upload,
        bool $removeResume,
        ?int $savedResumeId = null,
        ?CareerProfile $careerProfile = null,
        ?ScreeningSubmission $screening = null,
        ?string $expectedRevision = null,
    ): JobApplicationDraft {
        $newResume = match (true) {
            $removeResume => null,
            $savedResumeId !== null => $this->savedResumes->copy($applicantId, $savedResumeId),
            $upload !== null => $this->storage->store($applicantId, $upload),
            default => null,
        };

        try {
            [$draft, $replacedPath] = $this->listings->withLock($listingId, function () use ($listingId, $applicantId, $coverLetter, $newResume, $removeResume, $careerProfile, $screening, $expectedRevision): array {
                $listing = $this->listings->findPublishedById($listingId) ?? throw new JobListingNotFound;
                if ($screening !== null) {
                    $listing->screening()->snapshot($screening->version, $screening->answers, requireComplete: false);
                }
                if ($this->applications->existsForApplicantAndJob($applicantId, $listingId)) {
                    throw new DomainException('You have already applied to this job listing.');
                }

                $previous = $this->drafts->find($listingId, $applicantId);
                $this->checkRevision($previous, $expectedRevision);
                $oldResume = $previous?->resume;
                $draft = new JobApplicationDraft(
                    jobListingId: $listingId,
                    applicantId: $applicantId,
                    coverLetter: $coverLetter,
                    resume: $removeResume ? null : ($newResume ?? $oldResume),
                    revision: bin2hex(random_bytes(16)),
                    updatedAt: $this->clock->now(),
                    careerProfile: $careerProfile,
                    screening: $screening,
                );
                $this->drafts->save($draft);

                return [$draft, $oldResume?->path !== $draft->resume?->path ? $oldResume?->path : null];
            });
        } catch (Throwable $exception) {
            if ($newResume !== null) {
                $this->storage->delete($newResume->path);
            }
            throw $exception;
        }

        if ($replacedPath !== null) {
            $this->storage->delete($replacedPath);
        }

        return $draft;
    }

    public function discard(int $listingId, int $applicantId, ?string $expectedRevision = null): void
    {
        $resume = $this->listings->withLock($listingId, function () use ($listingId, $applicantId, $expectedRevision): ?ResumeAttachment {
            $draft = $this->drafts->find($listingId, $applicantId);
            $this->checkRevision($draft, $expectedRevision);
            $this->drafts->delete($listingId, $applicantId);

            return $draft?->resume;
        });
        if ($resume !== null) {
            $this->storage->delete($resume->path);
        }
    }

    private function checkRevision(?JobApplicationDraft $draft, ?string $expectedRevision): void
    {
        if ($expectedRevision !== null && $expectedRevision !== ($draft?->revision ?? 'missing')) {
            throw new JobApplicationDraftConflict;
        }
    }
}
