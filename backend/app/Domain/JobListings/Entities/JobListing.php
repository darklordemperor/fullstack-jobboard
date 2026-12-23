<?php

namespace App\Domain\JobListings\Entities;

use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use App\Domain\JobListings\ValueObjects\SalaryRange;
use App\Domain\JobListings\ValueObjects\ScreeningQuestionnaire;
use DateTimeImmutable;
use DomainException;

final readonly class JobListing
{
    public function __construct(
        public int $id,
        public int $employerId,
        public string $employerName,
        public string $title,
        public string $description,
        public string $location,
        public EmploymentType $employmentType,
        public string $category,
        public SalaryRange $salary,
        public string $currency,
        public JobListingStatus $status,
        public ?DateTimeImmutable $publishedAt,
        public DateTimeImmutable $createdAt,
        public DateTimeImmutable $updatedAt,
        public int $applicationsCount = 0,
        public int $shortlistedCount = 0,
        public ?int $hiringTarget = null,
        public int $hiredCount = 0,
        public bool $moderationHidden = false,
        public ?string $applicationDeadline = null,
        public array $screeningQuestions = [],
        public bool $hasCompanyLogo = false,
        public ?string $workMode = null,
    ) {}

    public function screening(): ScreeningQuestionnaire
    {
        return new ScreeningQuestionnaire($this->screeningQuestions);
    }

    public function belongsTo(int $employerId): bool
    {
        return $this->employerId === $employerId;
    }

    public function ensureHiringOpening(): void
    {
        if ($this->hiringTarget !== null && $this->hiredCount >= $this->hiringTarget) {
            throw new DomainException('All openings for this job have been filled.');
        }
    }

    public function updateDetails(
        string $title,
        string $description,
        string $location,
        EmploymentType $employmentType,
        string $category,
        SalaryRange $salary,
        DateTimeImmutable $updatedAt,
        ?int $hiringTarget,
        ?string $applicationDeadline,
        ?array $screeningQuestions = null,
        ?string $workMode = null,
    ): self {
        if ($this->status === JobListingStatus::Closed) {
            throw new DomainException('Closed job listings cannot be edited.');
        }
        if ($this->status === JobListingStatus::Published && JobListingDeadline::passed($this->applicationDeadline, $updatedAt)) {
            throw new DomainException('The application deadline has passed. Duplicate the listing to open a new round.');
        }
        if (JobListingDeadline::passed($applicationDeadline, $updatedAt)) {
            throw new DomainException('The application deadline must be today or later in Thailand.');
        }
        if ($hiringTarget !== null && $hiringTarget < $this->hiredCount) {
            throw new DomainException('The hiring target cannot be lower than the number of hires.');
        }

        $status = $this->status;
        if ($status === JobListingStatus::Published && $hiringTarget !== null && $hiringTarget === $this->hiredCount) {
            $status = JobListingStatus::Closed;
        }

        return new self(
            id: $this->id,
            employerId: $this->employerId,
            employerName: $this->employerName,
            title: $title,
            description: $description,
            location: $location,
            employmentType: $employmentType,
            category: $category,
            salary: $salary,
            currency: $this->currency,
            status: $status,
            publishedAt: $this->publishedAt,
            createdAt: $this->createdAt,
            updatedAt: $updatedAt,
            applicationsCount: $this->applicationsCount,
            shortlistedCount: $this->shortlistedCount,
            hiringTarget: $hiringTarget,
            hiredCount: $this->hiredCount,
            moderationHidden: $this->moderationHidden,
            applicationDeadline: $applicationDeadline,
            screeningQuestions: $screeningQuestions ?? $this->screeningQuestions,
            hasCompanyLogo: $this->hasCompanyLogo,
            workMode: $workMode,
        );
    }

    public function publish(DateTimeImmutable $publishedAt): self
    {
        if ($this->status === JobListingStatus::Closed) {
            throw new DomainException('Closed job listings cannot be published.');
        }
        if (JobListingDeadline::passed($this->applicationDeadline, $publishedAt)) {
            throw new DomainException('The application deadline must be today or later in Thailand.');
        }
        $this->ensureHiringOpening();

        return new self(
            id: $this->id,
            employerId: $this->employerId,
            employerName: $this->employerName,
            title: $this->title,
            description: $this->description,
            location: $this->location,
            employmentType: $this->employmentType,
            category: $this->category,
            salary: $this->salary,
            currency: $this->currency,
            status: JobListingStatus::Published,
            publishedAt: $this->publishedAt ?? $publishedAt,
            createdAt: $this->createdAt,
            updatedAt: $publishedAt,
            applicationsCount: $this->applicationsCount,
            shortlistedCount: $this->shortlistedCount,
            hiringTarget: $this->hiringTarget,
            hiredCount: $this->hiredCount,
            moderationHidden: $this->moderationHidden,
            applicationDeadline: $this->applicationDeadline,
            screeningQuestions: $this->screeningQuestions,
            hasCompanyLogo: $this->hasCompanyLogo,
            workMode: $this->workMode,
        );
    }

    public function close(DateTimeImmutable $closedAt): self
    {
        return new self(
            id: $this->id,
            employerId: $this->employerId,
            employerName: $this->employerName,
            title: $this->title,
            description: $this->description,
            location: $this->location,
            employmentType: $this->employmentType,
            category: $this->category,
            salary: $this->salary,
            currency: $this->currency,
            status: JobListingStatus::Closed,
            publishedAt: $this->publishedAt,
            createdAt: $this->createdAt,
            updatedAt: $closedAt,
            applicationsCount: $this->applicationsCount,
            shortlistedCount: $this->shortlistedCount,
            hiringTarget: $this->hiringTarget,
            hiredCount: $this->hiredCount,
            moderationHidden: $this->moderationHidden,
            applicationDeadline: $this->applicationDeadline,
            screeningQuestions: $this->screeningQuestions,
            hasCompanyLogo: $this->hasCompanyLogo,
            workMode: $this->workMode,
        );
    }
}
