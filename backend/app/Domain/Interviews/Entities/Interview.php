<?php

namespace App\Domain\Interviews\Entities;

use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\Interviews\Enums\RescheduleProposalStatus;
use App\Domain\Interviews\ValueObjects\InterviewSlot;
use App\Domain\Interviews\ValueObjects\RescheduleProposal;
use DateTimeImmutable;
use DomainException;

final readonly class Interview
{
    public function __construct(
        public int $id,
        public int $jobApplicationId,
        public int $jobListingId,
        public string $jobTitle,
        public int $employerId,
        public string $employerName,
        public int $candidateId,
        public string $candidateName,
        public string $candidateEmail,
        public DateTimeImmutable $scheduledAt,
        public int $durationMinutes,
        public string $timezone,
        public string $location,
        public ?string $notes,
        public InterviewStatus $status,
        public ?DateTimeImmutable $confirmedAt,
        public ?DateTimeImmutable $cancelledAt,
        public ?DateTimeImmutable $completedAt,
        public DateTimeImmutable $createdAt,
        public DateTimeImmutable $updatedAt,
        public ?DateTimeImmutable $declinedAt = null,
        public ?RescheduleProposal $rescheduleProposal = null,
        public ?DateTimeImmutable $noShowAt = null,
        public int $calendarSequence = 0,
        public ?InterviewSlot $previousSlot = null,
    ) {}

    public function belongsToEmployer(int $employerId): bool
    {
        return $this->employerId === $employerId;
    }

    public function belongsToCandidate(int $candidateId): bool
    {
        return $this->candidateId === $candidateId;
    }

    public function endsAt(): DateTimeImmutable
    {
        return $this->scheduledAt->modify("+{$this->durationMinutes} minutes");
    }

    public function canCandidateRespond(DateTimeImmutable $at): bool
    {
        return $this->status->isActive() && $this->scheduledAt > $at;
    }

    public function canRecordOutcome(DateTimeImmutable $at): bool
    {
        return $this->status === InterviewStatus::Confirmed && $this->endsAt() <= $at;
    }

    public static function validateSchedule(DateTimeImmutable $scheduledAt, int $durationMinutes, DateTimeImmutable $at): void
    {
        if ($scheduledAt <= $at) {
            throw new DomainException('Interview time must be in the future.');
        }
        if ($durationMinutes < 15 || $durationMinutes > 480) {
            throw new DomainException('Interview duration must be between 15 and 480 minutes.');
        }
    }

    public function confirm(DateTimeImmutable $confirmedAt): self
    {
        if ($this->status !== InterviewStatus::Scheduled) {
            throw new DomainException('Only a scheduled interview can be confirmed.');
        }
        if (! $this->canCandidateRespond($confirmedAt)) {
            throw new DomainException('This interview has already started.');
        }
        if ($this->rescheduleProposal?->status === RescheduleProposalStatus::Pending) {
            throw new DomainException('Wait for the employer to respond to the reschedule request.');
        }

        return $this->copy(
            status: InterviewStatus::Confirmed,
            confirmedAt: $confirmedAt,
            updatedAt: $confirmedAt,
            reviseCalendar: true,
        );
    }

    public function decline(DateTimeImmutable $declinedAt): self
    {
        if (! $this->canCandidateRespond($declinedAt)) {
            throw new DomainException('Only an upcoming interview can be declined.');
        }

        return $this->copy(
            status: InterviewStatus::Declined,
            declinedAt: $declinedAt,
            rescheduleProposal: null,
            updatedAt: $declinedAt,
            reviseCalendar: true,
        );
    }

    public function requestReschedule(RescheduleProposal $proposal): self
    {
        if (! $this->canCandidateRespond($proposal->requestedAt)) {
            throw new DomainException('Only an upcoming interview can be proposed for rescheduling.');
        }
        if ($this->rescheduleProposal?->status === RescheduleProposalStatus::Pending) {
            throw new DomainException('A reschedule request is already pending.');
        }
        if ($proposal->scheduledAt <= $proposal->requestedAt || $proposal->scheduledAt == $this->scheduledAt) {
            throw new DomainException('Choose a different time in the future.');
        }

        return $this->copy(rescheduleProposal: $proposal, updatedAt: $proposal->requestedAt);
    }

    public function resolveReschedule(string $requestId, bool $accepted, DateTimeImmutable $at): self
    {
        $proposal = $this->rescheduleProposal;
        if (! $this->status->isActive() || $proposal?->status !== RescheduleProposalStatus::Pending || $proposal->id !== $requestId) {
            throw new DomainException('This reschedule request is no longer pending.');
        }
        if ($accepted && $proposal->scheduledAt <= $at) {
            throw new DomainException('The proposed interview time has already passed.');
        }

        $interview = $accepted ? $this->reschedule(
            scheduledAt: $proposal->scheduledAt,
            durationMinutes: $this->durationMinutes,
            timezone: $proposal->timezone,
            location: $this->location,
            notes: $this->notes,
            changedAt: $at,
        ) : $this;

        return $interview->copy(rescheduleProposal: $proposal->resolve($accepted, $at), updatedAt: $at);
    }

    public function reschedule(
        DateTimeImmutable $scheduledAt,
        int $durationMinutes,
        string $timezone,
        string $location,
        ?string $notes,
        DateTimeImmutable $changedAt,
    ): self {
        if (! $this->status->isActive()) {
            throw new DomainException('Only an active interview can be rescheduled.');
        }

        $slotChanged = $scheduledAt != $this->scheduledAt || $durationMinutes !== $this->durationMinutes || $timezone !== $this->timezone;

        return $this->copy(
            scheduledAt: $scheduledAt,
            durationMinutes: $durationMinutes,
            timezone: $timezone,
            location: $location,
            notes: $notes,
            status: InterviewStatus::Scheduled,
            confirmedAt: null,
            rescheduleProposal: null,
            updatedAt: $changedAt,
            reviseCalendar: $slotChanged || $location !== $this->location || $notes !== $this->notes || $this->status === InterviewStatus::Confirmed,
            previousSlot: $slotChanged ? new InterviewSlot($this->scheduledAt, $this->endsAt(), $this->timezone) : null,
        );
    }

    public function cancel(DateTimeImmutable $cancelledAt): self
    {
        if (! $this->status->isActive()) {
            throw new DomainException('Only an active interview can be cancelled.');
        }

        return $this->copy(
            status: InterviewStatus::Cancelled,
            cancelledAt: $cancelledAt,
            rescheduleProposal: null,
            updatedAt: $cancelledAt,
            reviseCalendar: true,
        );
    }

    public function complete(DateTimeImmutable $completedAt): self
    {
        $this->guardOutcome($completedAt, 'completed');

        return $this->copy(
            status: InterviewStatus::Completed,
            completedAt: $completedAt,
            rescheduleProposal: null,
            updatedAt: $completedAt,
        );
    }

    public function markNoShow(DateTimeImmutable $at): self
    {
        if ($this->status === InterviewStatus::NoShow) {
            return $this;
        }
        $this->guardOutcome($at, 'marked as a no-show');

        return $this->copy(
            status: InterviewStatus::NoShow,
            rescheduleProposal: null,
            updatedAt: $at,
            noShowAt: $at,
        );
    }

    private function guardOutcome(DateTimeImmutable $at, string $action): void
    {
        if ($this->status !== InterviewStatus::Confirmed) {
            throw new DomainException("Only a confirmed interview can be {$action}.");
        }
        if (! $this->canRecordOutcome($at)) {
            throw new DomainException("An interview cannot be {$action} before its scheduled end time.");
        }
    }

    private function copy(
        ?DateTimeImmutable $scheduledAt = null,
        ?int $durationMinutes = null,
        ?string $timezone = null,
        ?string $location = null,
        string|false|null $notes = false,
        ?InterviewStatus $status = null,
        DateTimeImmutable|false|null $confirmedAt = false,
        DateTimeImmutable|false|null $cancelledAt = false,
        DateTimeImmutable|false|null $completedAt = false,
        ?DateTimeImmutable $updatedAt = null,
        ?DateTimeImmutable $declinedAt = null,
        RescheduleProposal|false|null $rescheduleProposal = false,
        ?DateTimeImmutable $noShowAt = null,
        bool $reviseCalendar = false,
        ?InterviewSlot $previousSlot = null,
    ): self {
        return new self(
            id: $this->id,
            jobApplicationId: $this->jobApplicationId,
            jobListingId: $this->jobListingId,
            jobTitle: $this->jobTitle,
            employerId: $this->employerId,
            employerName: $this->employerName,
            candidateId: $this->candidateId,
            candidateName: $this->candidateName,
            candidateEmail: $this->candidateEmail,
            scheduledAt: $scheduledAt ?? $this->scheduledAt,
            durationMinutes: $durationMinutes ?? $this->durationMinutes,
            timezone: $timezone ?? $this->timezone,
            location: $location ?? $this->location,
            notes: $notes === false ? $this->notes : $notes,
            status: $status ?? $this->status,
            confirmedAt: $confirmedAt === false ? $this->confirmedAt : $confirmedAt,
            cancelledAt: $cancelledAt === false ? $this->cancelledAt : $cancelledAt,
            completedAt: $completedAt === false ? $this->completedAt : $completedAt,
            createdAt: $this->createdAt,
            updatedAt: $updatedAt ?? $this->updatedAt,
            declinedAt: $declinedAt ?? $this->declinedAt,
            rescheduleProposal: $rescheduleProposal === false ? $this->rescheduleProposal : $rescheduleProposal,
            noShowAt: $noShowAt ?? $this->noShowAt,
            calendarSequence: $this->calendarSequence + (int) $reviseCalendar,
            previousSlot: $previousSlot ?? $this->previousSlot,
        );
    }
}
