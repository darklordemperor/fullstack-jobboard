<?php

namespace App\Domain\JobApplications\Entities;

use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use App\Domain\JobListings\ValueObjects\ScreeningSubmission;
use DateTimeImmutable;

final readonly class JobApplicationDraft
{
    public function __construct(
        public int $jobListingId,
        public int $applicantId,
        public string $coverLetter,
        public ?ResumeAttachment $resume,
        public string $revision,
        public DateTimeImmutable $updatedAt,
        public ?CareerProfile $careerProfile = null,
        public ?ScreeningSubmission $screening = null,
    ) {}
}
