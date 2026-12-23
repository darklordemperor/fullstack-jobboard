<?php

namespace App\Application\JobApplications\Contracts;

use App\Domain\JobApplications\Enums\JobApplicationNextAction;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use Closure;
use DateTimeImmutable;

/** What applications need from interviews. The Interviews module implements it. */
interface ApplicationInterviews
{
    /**
     * Cancel active interviews. The caller holds the application transaction and runs the result after it commits.
     *
     * @return Closure(): void Notifies both participants of each cancellation.
     */
    public function cancelActive(int $applicationId, JobApplicationStatus $status, DateTimeImmutable $at): Closure;

    /** @return array{JobApplicationNextAction, DateTimeImmutable}|null */
    public function nextAction(int $applicationId, DateTimeImmutable $now): ?array;
}
