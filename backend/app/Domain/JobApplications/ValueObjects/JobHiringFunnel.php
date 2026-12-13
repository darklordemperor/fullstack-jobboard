<?php

namespace App\Domain\JobApplications\ValueObjects;

final readonly class JobHiringFunnel
{
    public function __construct(
        public int $applications,
        public int $reviewed,
        public int $shortlisted,
        public int $interviews,
        public int $offers,
        public int $hires,
        public int $rejections,
        public int $withdrawals,
        public int $offeredAfterInterview,
        public int $hiredAfterOffer,
        public ?float $averageDaysToHire,
        public array $sources = [],
        public array $campaignFunnel = [],
    ) {}

    public static function rate(int $passed, int $eligible): ?float
    {
        return $eligible === 0 ? null : round($passed * 100 / $eligible, 1);
    }
}
