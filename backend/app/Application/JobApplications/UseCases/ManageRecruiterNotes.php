<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobApplications\Repositories\RecruiterNoteRepository;
use Psr\Clock\ClockInterface;

final readonly class ManageRecruiterNotes
{
    public function __construct(
        private JobApplicationRepository $applications,
        private RecruiterNoteRepository $notes,
        private JobApplicationTransaction $transaction,
        private ClockInterface $clock,
    ) {}

    public function page(int $applicationId, int $ownerId, int $page): array
    {
        $this->authorize($applicationId, $ownerId);

        return $this->notes->page($applicationId, $page);
    }

    public function add(int $applicationId, int $ownerId, int $actorId, string $actorName, string $body, ?string $clientKey = null): array
    {
        return $this->transaction->run($applicationId, function () use ($applicationId, $ownerId, $actorId, $actorName, $body, $clientKey): array {
            $this->authorize($applicationId, $ownerId);

            return $this->notes->add($applicationId, $actorId, $actorName, $body, $this->clock->now(), $clientKey);
        });
    }

    private function authorize(int $applicationId, int $ownerId): void
    {
        $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;
        if (! $application->belongsToEmployer($ownerId)) {
            throw new JobApplicationAccessDenied;
        }
    }
}
