<?php

namespace App\Domain\JobListings\ValueObjects;

final readonly class RecruitingPermissions
{
    public function __construct(public bool $manageListings, public bool $manageApplications) {}

    public function allows(string $area): bool
    {
        return match ($area) {
            'listings' => $this->manageListings,
            'applications' => $this->manageApplications,
            'view' => $this->manageListings || $this->manageApplications,
            default => false,
        };
    }
}
