<?php

namespace App\Domain\Interviews\ValueObjects;

use App\Domain\Interviews\Enums\RescheduleProposalStatus;
use DateTimeImmutable;

final readonly class RescheduleProposal
{
    public function __construct(
        public string $id,
        public DateTimeImmutable $scheduledAt,
        public string $timezone,
        public ?string $reason,
        public DateTimeImmutable $requestedAt,
        public RescheduleProposalStatus $status = RescheduleProposalStatus::Pending,
        public ?DateTimeImmutable $resolvedAt = null,
    ) {}

    public function resolve(bool $accepted, DateTimeImmutable $at): self
    {
        return new self(
            id: $this->id,
            scheduledAt: $this->scheduledAt,
            timezone: $this->timezone,
            reason: $this->reason,
            requestedAt: $this->requestedAt,
            status: $accepted ? RescheduleProposalStatus::Accepted : RescheduleProposalStatus::Rejected,
            resolvedAt: $at,
        );
    }
}
