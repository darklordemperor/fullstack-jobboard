<?php

namespace App\Domain\JobApplications\Repositories;

interface InterviewChoices
{
    public function available(int $listingId, int $employerId, ?int $candidateId = null, ?int $recruiterId = null): array;

    public function offer(int $listingId, array $times, int $minutes, string $location, ?int $recruiterId = null): void;

    public function reserve(int $listingId, int $choiceId, int $applicationId, \Closure $schedule, ?int $recruiterId = null): int;
}
