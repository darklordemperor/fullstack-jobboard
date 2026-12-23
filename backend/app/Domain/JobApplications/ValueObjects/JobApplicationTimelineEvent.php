<?php

namespace App\Domain\JobApplications\ValueObjects;

use DateTimeImmutable;

final readonly class JobApplicationTimelineEvent
{
    public function __construct(
        public string $key,
        public string $type,
        public DateTimeImmutable $occurredAt,
        public ?DateTimeImmutable $relatedAt,
    ) {}
}
