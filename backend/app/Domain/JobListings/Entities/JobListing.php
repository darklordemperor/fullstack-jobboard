<?php

namespace App\Domain\JobListings\Entities;

use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Domain\JobListings\Enums\OpenCheckStatus;
use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use App\Domain\JobListings\ValueObjects\SalaryRange;
use App\Domain\JobListings\ValueObjects\ScreeningQuestionnaire;
use DateTimeImmutable;
use DomainException;

final readonly class JobListing
{
    /** A listing without a closing date is asked about after this many days, and again after each answer. */
    public const int OPEN_CHECK_AFTER_DAYS = 30;

    public const int OPEN_CHECK_ANSWER_DAYS = 14;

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
        public ?DateTimeImmutable $keptOpenAt = null,
        public ?DateTimeImmutable $openCheckSentAt = null,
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

        return $this->with([
            'title' => $title,
            'description' => $description,
            'location' => $location,
            'employmentType' => $employmentType,
            'category' => $category,
            'salary' => $salary,
            'status' => $status,
            'updatedAt' => $updatedAt,
            'hiringTarget' => $hiringTarget,
            'applicationDeadline' => $applicationDeadline,
            'screeningQuestions' => $screeningQuestions ?? $this->screeningQuestions,
            'workMode' => $workMode,
            // A closing date answers the question, so an earlier reminder no longer counts.
            'openCheckSentAt' => $applicationDeadline === null ? $this->openCheckSentAt : null,
        ]);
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

        return $this->with([
            'status' => JobListingStatus::Published,
            'publishedAt' => $this->publishedAt ?? $publishedAt,
            'updatedAt' => $publishedAt,
        ]);
    }

    public function close(DateTimeImmutable $closedAt): self
    {
        return $this->with(['status' => JobListingStatus::Closed, 'updatedAt' => $closedAt]);
    }

    public function keepOpen(DateTimeImmutable $answeredAt): self
    {
        if ($this->status !== JobListingStatus::Published || $this->applicationDeadline !== null) {
            throw new DomainException('Only an open job listing without a closing date can be kept open.');
        }

        return $this->with(['keptOpenAt' => $answeredAt, 'openCheckSentAt' => null, 'updatedAt' => $answeredAt]);
    }

    /** Null when nothing needs an answer. The listing itself always stays open. */
    public function openCheck(DateTimeImmutable $now): ?OpenCheckStatus
    {
        if ($this->status !== JobListingStatus::Published || $this->applicationDeadline !== null || $this->openCheckSentAt === null) {
            return null;
        }

        return $this->openCheckSentAt->modify('+'.self::OPEN_CHECK_ANSWER_DAYS.' days') <= $now
            ? OpenCheckStatus::Unanswered
            : OpenCheckStatus::Waiting;
    }

    /** @param  array<string, mixed>  $changes */
    private function with(array $changes): self
    {
        return new self(...array_merge(get_object_vars($this), $changes));
    }
}
