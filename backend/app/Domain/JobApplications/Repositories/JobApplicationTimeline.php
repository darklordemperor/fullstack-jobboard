<?php

namespace App\Domain\JobApplications\Repositories;

use App\Domain\JobApplications\ValueObjects\JobApplicationTimelinePage;
use DateTimeImmutable;

interface JobApplicationTimeline
{
    public function page(int $applicationId, int $page, int $perPage, DateTimeImmutable $now, bool $candidate = false, ?string $group = null): JobApplicationTimelinePage;
}
