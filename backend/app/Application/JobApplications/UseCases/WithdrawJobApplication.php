<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use Psr\Clock\ClockInterface;

final readonly class WithdrawJobApplication
{
    public function __construct(
        private JobApplicationRepository $applications,
        private JobApplicationNotifier $notifier,
        private JobApplicationTransaction $transaction,
        private InterviewRepository $interviews,
        private InterviewNotifier $interviewNotifier,
        private ClockInterface $clock,
    ) {}

    public function execute(int $applicationId, int $applicantId): JobApplication
    {
        [$withdrawn, $cancelled] = $this->transaction->run($applicationId, function () use ($applicationId, $applicantId): array {
            $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;

            if (! $application->belongsToApplicant($applicantId)) {
                throw new JobApplicationAccessDenied;
            }

            $now = $this->clock->now();

            return [
                $this->applications->save($application->withdraw($now)),
                $this->interviews->cancelActiveForApplication($applicationId, $now),
            ];
        });

        foreach ($cancelled as $interview) {
            $this->interviewNotifier->notifyBothOfApplicationCancellation($interview, $withdrawn->status);
        }
        $this->notifier->notifyEmployerOfWithdrawal($withdrawn);

        return $withdrawn;
    }
}
