<?php

namespace App\Application\Interviews\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\Interviews\DTOs\ScheduleInterviewData;
use App\Application\Interviews\Exceptions\InterviewAccessDenied;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use DomainException;
use Psr\Clock\ClockInterface;

final readonly class ScheduleInterview
{
    public function __construct(
        private JobApplicationRepository $applications,
        private InterviewRepository $interviews,
        private InterviewNotifier $notifier,
        private JobApplicationTransaction $transaction,
        private ClockInterface $clock,
    ) {}

    public function execute(ScheduleInterviewData $data): Interview
    {
        $interview = $this->transaction->run($data->jobApplicationId, function () use ($data): Interview {
            $application = $this->applications->findById($data->jobApplicationId)
                ?? throw new JobApplicationNotFound;

            if (! $application->belongsToEmployer($data->employerId)) {
                throw new InterviewAccessDenied;
            }

            if ($application->status !== JobApplicationStatus::Shortlisted) {
                throw new DomainException('Only shortlisted applications can be scheduled for an interview.');
            }

            Interview::validateSchedule($data->scheduledAt, $data->durationMinutes, $this->clock->now());

            return $this->interviews->create(
                jobApplicationId: $application->id,
                employerId: $data->employerId,
                candidateId: $application->applicantId,
                scheduledAt: $data->scheduledAt,
                durationMinutes: $data->durationMinutes,
                timezone: $data->timezone,
                location: $data->location,
                notes: $data->notes,
            );
        });

        $this->notifier->notifyCandidateOfSchedule($interview);

        return $interview;
    }
}
