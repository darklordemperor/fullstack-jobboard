<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use Psr\Clock\ClockInterface;

final readonly class UpdateJobApplicationStatus
{
    public function __construct(
        private JobApplicationRepository $applications,
        private JobApplicationNotifier $notifier,
        private JobApplicationTransaction $transaction,
        private InterviewRepository $interviews,
        private InterviewNotifier $interviewNotifier,
        private ClockInterface $clock,
    ) {}

    public function execute(
        int $applicationId,
        int $employerId,
        JobApplicationStatus $status,
    ): JobApplication {
        [$updated, $changed, $cancelled] = $this->transaction->run($applicationId, function () use ($applicationId, $employerId, $status): array {
            $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;

            if (! $application->belongsToEmployer($employerId)) {
                throw new JobApplicationAccessDenied;
            }

            if ($application->status === $status) {
                return [$application, false, []];
            }

            $now = $this->clock->now();
            $updated = $this->applications->save($application->transitionTo($status, $now));
            $cancelled = $status === JobApplicationStatus::Rejected
                ? $this->interviews->cancelActiveForApplication($applicationId, $now)
                : [];

            return [$updated, true, $cancelled];
        });

        foreach ($cancelled as $interview) {
            $this->interviewNotifier->notifyBothOfApplicationCancellation($interview, $updated->status);
        }
        if ($changed) {
            $this->notifier->notifyApplicantOfStatusChange($updated);
        }

        return $updated;
    }
}
