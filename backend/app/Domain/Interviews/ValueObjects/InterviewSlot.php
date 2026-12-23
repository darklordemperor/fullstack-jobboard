<?php

namespace App\Domain\Interviews\ValueObjects;

use DateTimeImmutable;

final readonly class InterviewSlot
{
    public function __construct(
        public DateTimeImmutable $startsAt,
        public DateTimeImmutable $endsAt,
        public string $timezone,
    ) {}
}
