<?php

namespace App\Domain\JobApplications\Repositories;

interface InterviewScorecards
{
    public function detail(int $listing, int $interview): array;

    public function publish(int $listing, array $criteria): void;

    public function score(int $listing, int $interview, int $actor, int $version, array $answers): bool;
}
