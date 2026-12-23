<?php

namespace App\Domain\JobApplications\Repositories;

use App\Domain\JobApplications\Entities\JobApplicationDraft;

interface JobApplicationDraftRepository
{
    public function find(int $jobListingId, int $applicantId): ?JobApplicationDraft;

    public function save(JobApplicationDraft $draft): void;

    public function delete(int $jobListingId, int $applicantId): void;
}
