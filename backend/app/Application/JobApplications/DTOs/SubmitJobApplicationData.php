<?php

namespace App\Application\JobApplications\DTOs;

use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobListings\ValueObjects\ScreeningSubmission;

final readonly class SubmitJobApplicationData
{
    public function __construct(
        public int $jobListingId,
        public int $applicantId,
        public string $coverLetter,
        public ?ResumeUploadData $resume,
        public ?string $draftResumeRevision = null,
        public ?int $savedResumeId = null,
        public ?CareerProfile $careerProfile = null,
        public ?ScreeningSubmission $screening = null,
        public ?string $source = null,
    ) {}
}
