<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\Interviews\DTOs\RescheduleInterviewData;
use App\Application\Interviews\Exceptions\InterviewAccessDenied;
use App\Application\Interviews\Exceptions\InterviewNotFound;
use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Repositories\InterviewRepository;
use Psr\Clock\ClockInterface;

final readonly class RescheduleInterview
{
    public function __construct(
        private InterviewRepository $interviews,
        private InterviewNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    public function execute(RescheduleInterviewData $data): Interview
    {
        $updated = $this->interviews->update($data->interviewId, function (Interview $interview) use ($data): Interview {
            if (! $interview->belongsToEmployer($data->employerId)) {
                throw new InterviewAccessDenied;
            }

            $now = $this->clock->now();
            Interview::validateSchedule($data->scheduledAt, $data->durationMinutes, $now);

            return $interview->reschedule(
                scheduledAt: $data->scheduledAt,
                durationMinutes: $data->durationMinutes,
                timezone: $data->timezone,
                location: $data->location,
                notes: $data->notes,
                changedAt: $now,
            );
        }) ?? throw new InterviewNotFound;
        $this->notifier->notifyCandidateOfSchedule($updated, true);

        return $updated;
    }
}
