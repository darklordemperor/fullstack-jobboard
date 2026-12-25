<?php

namespace App\Domain\Admin\ValueObjects;

/** What the employers who closed their account in one month left behind, as sums. */
final readonly class AdminClosureMonth
{
    /** @param array<string, int> $reasons */
    public function __construct(
        public string $month,
        public int $accounts,
        public array $reasons,
        public int $teamMembers,
        public int $feedbackCount,
        public ?float $averageScore,
        public int $talentPool,
        public int $templates,
        public int $draftListings,
    ) {}
}
