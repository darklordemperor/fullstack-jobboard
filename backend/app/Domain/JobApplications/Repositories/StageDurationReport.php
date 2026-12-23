<?php

namespace App\Domain\JobApplications\Repositories;

interface StageDurationReport
{
    public function summary(int $owner, ?int $listing, ?string $from, ?string $to, ?string $stage, int $page): array;
}
