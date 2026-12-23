<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Contracts\ApplicationInterviews;
use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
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
        private ApplicationInterviews $interviews,
        private ClockInterface $clock,
    ) {}

    public function execute(
        int $applicationId,
        int $employerId,
        JobApplicationStatus $status,
    ): JobApplication {
        [$updated, $changed, $notifyCancelled] = $this->transaction->run($applicationId, function () use ($applicationId, $employerId, $status): array {
            $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;

            if (! $application->belongsToEmployer($employerId)) {
                throw new JobApplicationAccessDenied;
            }

            if ($application->status === $status) {
                return [$application, false, null];
            }

            $now = $this->clock->now();
            $updated = $this->applications->save($application->transitionTo($status, $now));
            $notifyCancelled = $status === JobApplicationStatus::Rejected
                ? $this->interviews->cancelActive($applicationId, $updated->status, $now)
                : null;

            return [$updated, true, $notifyCancelled];
        });

        if ($notifyCancelled !== null) {
            $notifyCancelled();
        }
        if ($changed) {
            $this->notifier->notifyApplicantOfStatusChange($updated);
        }

        return $updated;
    }
}
