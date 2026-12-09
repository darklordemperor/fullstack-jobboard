<?php

namespace App\Domain\JobApplications\ValueObjects;

final readonly class JobApplicationTimelinePage
{
    /** @param list<JobApplicationTimelineEvent> $items */
    public function __construct(
        public array $items,
        public int $currentPage,
        public int $perPage,
        public int $lastPage,
        public int $total,
    ) {}
}
