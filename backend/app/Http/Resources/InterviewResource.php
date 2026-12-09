<?php

namespace App\Http\Resources;

use App\Domain\Interviews\Entities\Interview;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Psr\Clock\ClockInterface;

class InterviewResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var Interview $interview */
        $interview = $this->resource;
        $proposal = $interview->rescheduleProposal;
        $now = app(ClockInterface::class)->now();

        return [
            'id' => $interview->id,
            'jobApplicationId' => $interview->jobApplicationId,
            'jobListing' => [
                'id' => $interview->jobListingId,
                'title' => $interview->jobTitle,
            ],
            'employer' => [
                'id' => $interview->employerId,
                'name' => $interview->employerName,
            ],
            'candidate' => [
                'id' => $interview->candidateId,
                'name' => $interview->candidateName,
                'email' => $interview->candidateEmail,
            ],
            'scheduledAt' => $this->utc($interview->scheduledAt),
            'endsAt' => $this->utc($interview->endsAt()),
            'durationMinutes' => $interview->durationMinutes,
            'timezone' => $interview->timezone,
            'calendarSequence' => $interview->calendarSequence,
            'previousSlot' => $interview->previousSlot === null ? null : [
                'startsAt' => $this->utc($interview->previousSlot->startsAt),
                'endsAt' => $this->utc($interview->previousSlot->endsAt),
                'timezone' => $interview->previousSlot->timezone,
            ],
            'location' => $interview->location,
            'notes' => $interview->notes,
            'status' => $interview->status->value,
            'confirmedAt' => $this->utc($interview->confirmedAt),
            'cancelledAt' => $this->utc($interview->cancelledAt),
            'completedAt' => $this->utc($interview->completedAt),
            'declinedAt' => $this->utc($interview->declinedAt),
            'noShowAt' => $this->utc($interview->noShowAt),
            'canCandidateRespond' => $interview->canCandidateRespond($now),
            'canRecordOutcome' => $interview->canRecordOutcome($now),
            'rescheduleProposal' => $proposal === null ? null : [
                'id' => $proposal->id,
                'scheduledAt' => $this->utc($proposal->scheduledAt),
                'timezone' => $proposal->timezone,
                'reason' => $proposal->reason,
                'requestedAt' => $this->utc($proposal->requestedAt),
                'status' => $proposal->status->value,
                'resolvedAt' => $this->utc($proposal->resolvedAt),
            ],
            'createdAt' => $this->utc($interview->createdAt),
            'updatedAt' => $this->utc($interview->updatedAt),
        ];
    }

    private function utc(?DateTimeImmutable $value): ?string
    {
        return $value?->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.u\Z');
    }
}
