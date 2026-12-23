<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use Psr\Clock\ClockInterface;

final readonly class RevokeJobOffer
{
    public function __construct(
        private JobApplicationRepository $applications,
        private JobApplicationTransaction $transaction,
        private JobApplicationNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    public function execute(int $applicationId, int $employerId, string $offerId): JobApplication
    {
        [$updated, $changed] = $this->transaction->run($applicationId, function () use ($applicationId, $employerId, $offerId): array {
            $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;
            if (! $application->belongsToEmployer($employerId)) {
                throw new JobApplicationAccessDenied;
            }

            $revoked = $application->revokeOffer($offerId, $this->clock->now());

            return $revoked === $application ? [$application, false] : [$this->applications->save($revoked), true];
        });

        if ($changed) {
            $this->notifier->notifyApplicantOfRevokedOffer($updated);
        }

        return $updated;
    }
}
