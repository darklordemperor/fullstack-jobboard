<?php

namespace App\Domain\JobApplications\Entities;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Enums\JobOfferStatus;
use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobApplications\ValueObjects\JobOffer;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use DateTimeImmutable;
use DateTimeZone;
use DomainException;

final readonly class JobApplication
{
    public function __construct(
        public int $id,
        public int $jobListingId,
        public string $jobTitle,
        public int $employerId,
        public int $applicantId,
        public string $applicantName,
        public string $applicantEmail,
        public string $coverLetter,
        public ?ResumeAttachment $resume,
        public JobApplicationStatus $status,
        public DateTimeImmutable $statusChangedAt,
        public ?DateTimeImmutable $withdrawnAt,
        public DateTimeImmutable $createdAt,
        public DateTimeImmutable $updatedAt,
        public ?JobOffer $offer = null,
        public bool $hiringTargetReached = false,
        public ?CareerProfile $careerProfile = null,
        public array $screeningResponses = [],
        public ?int $assignedRecruiterId = null,
    ) {}

    public function belongsToEmployer(int $employerId): bool
    {
        return $this->employerId === $employerId;
    }

    public function belongsToApplicant(int $applicantId): bool
    {
        return $this->applicantId === $applicantId;
    }

    public function canBeViewedBy(int $userId, UserRole $role): bool
    {
        return match ($role) {
            UserRole::Employer => $this->belongsToEmployer($userId),
            UserRole::Jobseeker => $this->belongsToApplicant($userId),
            UserRole::Admin => false,
        };
    }

    public function transitionTo(JobApplicationStatus $status, DateTimeImmutable $changedAt): self
    {
        if ($status === $this->status) {
            return $this;
        }

        $allowedTransitions = match ($this->status) {
            JobApplicationStatus::Submitted => [
                JobApplicationStatus::Reviewing,
                JobApplicationStatus::Shortlisted,
                JobApplicationStatus::Rejected,
            ],
            JobApplicationStatus::Reviewing => [
                JobApplicationStatus::Shortlisted,
                JobApplicationStatus::Rejected,
            ],
            JobApplicationStatus::Shortlisted => [
                JobApplicationStatus::Rejected,
            ],
            JobApplicationStatus::Rejected, JobApplicationStatus::Hired, JobApplicationStatus::Withdrawn => [],
        };

        if (! in_array($status, $allowedTransitions, true)) {
            throw new DomainException("Application cannot move from {$this->status->value} to {$status->value}.");
        }

        return $this->change($changedAt, $status, $status === JobApplicationStatus::Rejected ? $this->cancelPendingOffer($changedAt) : $this->offer);
    }

    public function withdraw(DateTimeImmutable $withdrawnAt): self
    {
        if (! in_array($this->status, [
            JobApplicationStatus::Submitted,
            JobApplicationStatus::Reviewing,
            JobApplicationStatus::Shortlisted,
        ], true)) {
            throw new DomainException("Application cannot be withdrawn from {$this->status->value} status.");
        }

        return $this->change($withdrawnAt, JobApplicationStatus::Withdrawn, $this->cancelPendingOffer($withdrawnAt));
    }

    public function sendOffer(string $terms, DateTimeImmutable $at, ?DateTimeImmutable $expiresAt = null): self
    {
        if ($this->status !== JobApplicationStatus::Shortlisted) {
            throw new DomainException('Only shortlisted applicants can receive a job offer.');
        }
        if ($this->offer?->at($at)->status === JobOfferStatus::Pending) {
            throw new DomainException('A job offer is already awaiting a response.');
        }

        $expiresAt ??= $at->modify('+7 days');
        if ($expiresAt <= $at) {
            throw new DomainException('The response deadline must be in the future.');
        }
        if ((int) $expiresAt->setTimezone(new DateTimeZone('UTC'))->format('Y') > 9999) {
            throw new DomainException('The response deadline is outside the supported date range.');
        }

        return $this->change($at, $this->status, new JobOffer(bin2hex(random_bytes(16)), $terms, $at, expiresAt: $expiresAt));
    }

    public function respondToOffer(string $offerId, bool $accepted, DateTimeImmutable $at): self
    {
        $decision = $accepted ? JobOfferStatus::Accepted : JobOfferStatus::Declined;
        if ($this->offer?->id === $offerId && $this->offer->status === $decision) {
            return $this;
        }

        return $this->change(
            $at,
            $accepted ? JobApplicationStatus::Hired : $this->status,
            $this->pendingOffer($offerId, $at)->resolve($decision, $at),
        );
    }

    public function revokeOffer(string $offerId, DateTimeImmutable $at): self
    {
        if ($this->offer?->id === $offerId && $this->offer->status === JobOfferStatus::Revoked) {
            return $this;
        }

        return $this->change($at, $this->status, $this->pendingOffer($offerId, $at)->resolve(JobOfferStatus::Revoked, $at));
    }

    private function pendingOffer(string $offerId, DateTimeImmutable $at): JobOffer
    {
        $offer = $this->offer?->at($at);
        if ($offer?->id === $offerId && $offer->status === JobOfferStatus::Expired) {
            throw new DomainException('This job offer has expired.');
        }
        if ($this->status !== JobApplicationStatus::Shortlisted || $offer?->id !== $offerId || $offer->status !== JobOfferStatus::Pending) {
            throw new DomainException('This job offer is no longer awaiting a response.');
        }

        return $offer;
    }

    private function cancelPendingOffer(DateTimeImmutable $at): ?JobOffer
    {
        $offer = $this->offer?->at($at);

        return $offer?->status === JobOfferStatus::Pending
            ? $offer->resolve(JobOfferStatus::Cancelled, $at)
            : $offer;
    }

    private function change(DateTimeImmutable $at, JobApplicationStatus $status, ?JobOffer $offer): self
    {
        return new self(
            id: $this->id,
            jobListingId: $this->jobListingId,
            jobTitle: $this->jobTitle,
            employerId: $this->employerId,
            applicantId: $this->applicantId,
            applicantName: $this->applicantName,
            applicantEmail: $this->applicantEmail,
            coverLetter: $this->coverLetter,
            resume: $this->resume,
            status: $status,
            statusChangedAt: $status === $this->status ? $this->statusChangedAt : $at,
            withdrawnAt: $status === JobApplicationStatus::Withdrawn ? $at : $this->withdrawnAt,
            createdAt: $this->createdAt,
            updatedAt: $at,
            offer: $offer,
            hiringTargetReached: $this->hiringTargetReached,
            careerProfile: $this->careerProfile,
            screeningResponses: $this->screeningResponses,
        );
    }
}
