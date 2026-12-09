<?php

namespace App\Domain\JobApplications\Repositories;

use App\Domain\JobApplications\Entities\SavedResume;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use Closure;
use DateTimeImmutable;

interface SavedResumeRepository
{
    /** @return list<SavedResume> */
    public function listForApplicant(int $applicantId): array;

    public function create(int $applicantId, ResumeAttachment $attachment, DateTimeImmutable $at): SavedResume;

    /**
     * @template T
     *
     * @param  Closure(?SavedResume): T  $action
     * @return T
     */
    public function withLock(int $applicantId, int $id, Closure $action): mixed;

    public function delete(int $applicantId, int $id): void;
}
