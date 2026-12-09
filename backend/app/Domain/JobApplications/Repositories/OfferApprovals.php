<?php

namespace App\Domain\JobApplications\Repositories;

interface OfferApprovals
{
    public function latest(int $application): ?array;

    public function draft(int $application, int $actor, string $terms, ?string $expires): void;

    public function resolve(int $application, int $approval, bool $approve, ?string $reason, \Closure $send): void;
}
