<?php

namespace App\Domain\Admin\ValueObjects;

/** Numbers only: this must never say which jobs a person viewed or searched for. */
final readonly class AdminAccountActivity
{
    public function __construct(
        public AdminUserSummary $user,
        public ?string $lastActiveOn,
        public ?int $jobs,
        public int $applications,
    ) {}
}
