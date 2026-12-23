<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Contracts\ApplicationInterviews;
use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use Psr\Clock\ClockInterface;

final readonly class WithdrawJobApplication
{
    public function __construct(
        private JobApplicationRepository $applications,
        private JobApplicationNotifier $notifier,
        private JobApplicationTransaction $transaction,
        private ApplicationInterviews $interviews,
        private ClockInterface $clock,
    ) {}

    public function execute(int $applicationId, int $applicantId): JobApplication
    {
        [$withdrawn, $notifyCancelled] = $this->transaction->run($applicationId, function () use ($applicationId, $applicantId): array {
            $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;

            if (! $application->belongsToApplicant($applicantId)) {
                throw new JobApplicationAccessDenied;
            }

            $now = $this->clock->now();
            $withdrawn = $this->applications->save($application->withdraw($now));

            return [$withdrawn, $this->interviews->cancelActive($applicationId, $withdrawn->status, $now)];
        });

        $notifyCancelled();
        $this->notifier->notifyEmployerOfWithdrawal($withdrawn);

        return $withdrawn;
    }
}
