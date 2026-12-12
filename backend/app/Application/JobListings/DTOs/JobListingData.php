<?php

namespace App\Application\JobListings\DTOs;

use App\Domain\JobListings\Enums\EmploymentType;

final readonly class JobListingData
{
    public function __construct(
        public string $title,
        public string $description,
        public string $location,
        public EmploymentType $employmentType,
        public string $category,
        public int $salaryMinimum,
        public int $salaryMaximum,
        public ?int $hiringTarget = null,
        public bool $hasHiringTarget = false,
        public ?string $applicationDeadline = null,
        public bool $hasApplicationDeadline = false,
        public ?array $screeningQuestions = null,
        public ?string $workMode = null,
        public bool $hasWorkMode = false,
    ) {}
}
