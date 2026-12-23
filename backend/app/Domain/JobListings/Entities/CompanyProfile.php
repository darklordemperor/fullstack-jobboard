<?php

namespace App\Domain\JobListings\Entities;

final readonly class CompanyProfile
{
    public function __construct(
        public int $employerId,
        public string $name,
        public string $description,
        public ?string $website,
        public ?string $logoPath = null,
    ) {}
}
