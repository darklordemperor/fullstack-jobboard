<?php

namespace App\Domain\JobApplications\Repositories;

interface OnboardingChecklist
{
    /** @return list<array{title: string, responsible: 'employer'|'jobseeker', daysAfterAcceptance: int}> */
    public function template(int $employer): array;

    /** @param list<array{title: string, responsible: 'employer'|'jobseeker', daysAfterAcceptance: int}> $tasks */
    public function saveTemplate(int $employer, array $tasks): void;

    public function initialize(int $application, string $offer, int $employer, \DateTimeImmutable $accepted): void;

    public function items(int $application, string $offer): array;

    public function complete(int $application, string $offer, int $task, string $role): bool;

    public function sendReminders(\DateTimeImmutable $now, ?int $only = null): int;

    /** @return iterable<int> */
    public function pendingReminderIds(\DateTimeImmutable $now): iterable;
}
