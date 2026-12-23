<?php

namespace App\Domain\Interviews\Repositories;

use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\Interviews\ValueObjects\InterviewPage;
use Closure;
use DateTimeImmutable;

interface InterviewRepository
{
    /** The caller holds the application transaction during scheduling. */
    public function create(
        int $jobApplicationId,
        int $employerId,
        int $candidateId,
        DateTimeImmutable $scheduledAt,
        int $durationMinutes,
        string $timezone,
        string $location,
        ?string $notes,
    ): Interview;

    public function searchByEmployer(
        int $employerId,
        ?InterviewStatus $status,
        int $page,
        int $perPage,
    ): InterviewPage;

    public function find(int $id, bool $lock = false): ?Interview;

    public function searchByCandidate(
        int $candidateId,
        ?InterviewStatus $status,
        int $page,
        int $perPage,
    ): InterviewPage;

    /** @return list<Interview> */
    public function activeForApplication(int $applicationId): array;

    /** @param Closure(Interview): Interview $change */
    public function update(int $id, Closure $change): ?Interview;

    /** @return list<int> */
    public function dueReminderIds(DateTimeImmutable $now, DateTimeImmutable $until, int $afterId): array;

    /** @param Closure(Interview): ?DateTimeImmutable $send */
    public function sendReminderOnce(int $id, Closure $send): bool;

    /**
     * The caller holds the application transaction during cancellation.
     *
     * @return list<Interview>
     */
    public function cancelActiveForApplication(int $applicationId, DateTimeImmutable $cancelledAt): array;
}
