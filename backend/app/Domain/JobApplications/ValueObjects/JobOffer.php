<?php

namespace App\Domain\JobApplications\ValueObjects;

use App\Domain\JobApplications\Enums\JobOfferStatus;
use DateTimeImmutable;

final readonly class JobOffer
{
    public function __construct(
        public string $id,
        public string $terms,
        public DateTimeImmutable $sentAt,
        public JobOfferStatus $status = JobOfferStatus::Pending,
        public ?DateTimeImmutable $resolvedAt = null,
        public ?DateTimeImmutable $expiresAt = null,
    ) {}

    public function resolve(JobOfferStatus $status, DateTimeImmutable $at): self
    {
        return new self($this->id, $this->terms, $this->sentAt, $status, $at, $this->expiresAt);
    }

    public function at(DateTimeImmutable $at): self
    {
        if ($this->status === JobOfferStatus::Pending && $this->expiresAt !== null && $this->expiresAt <= $at) {
            return $this->resolve(JobOfferStatus::Expired, $this->expiresAt);
        }

        return $this;
    }
}
