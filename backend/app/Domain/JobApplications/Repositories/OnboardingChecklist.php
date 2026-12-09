<?php

namespace App\Domain\JobApplications\Repositories;

interface OnboardingChecklist
{
    public function initialize(int $application, string $offer, \DateTimeImmutable $accepted): void;

    public function items(int $application, string $offer): array;

    public function complete(int $application, string $offer, int $task, string $role): bool;
}
