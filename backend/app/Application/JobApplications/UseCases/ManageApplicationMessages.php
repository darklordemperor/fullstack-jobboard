<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Repositories\ApplicationMessageRepository;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use Closure;
use DomainException;
use Psr\Clock\ClockInterface;

final readonly class ManageApplicationMessages
{
    public function __construct(
        private JobApplicationRepository $applications,
        private ApplicationMessageRepository $messages,
        private JobApplicationTransaction $transaction,
        private JobApplicationNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    public function inbox(int $workspaceId, int $actorId, UserRole $role, bool $unreadOnly, int $page): array
    {
        if ($role === UserRole::Admin) {
            throw new JobApplicationAccessDenied;
        }

        return $this->messages->inbox($workspaceId, $actorId, $role, $unreadOnly, $page);
    }

    public function page(int $applicationId, int $workspaceId, int $actorId, UserRole $role, int $page): array
    {
        $this->authorize($applicationId, $workspaceId, $role);

        return $this->messages->page($applicationId, $actorId, $role, $page);
    }

    public function send(int $applicationId, int $workspaceId, int $actorId, string $actorName, UserRole $role, string $clientKey, string $body, ?Closure $attach = null): array
    {
        return $this->transaction->run($applicationId, function () use ($applicationId, $workspaceId, $actorId, $actorName, $role, $clientKey, $body, $attach): array {
            $application = $this->authorize($applicationId, $workspaceId, $role);
            $result = $this->messages->send($applicationId, $actorId, $actorName, $role, $clientKey, $body, $this->clock->now());
            if ($attach !== null) {
                $attach($result['message']['id'], $result['created']);
            }
            if ($result['created']) {
                $this->notifier->notifyOfMessage($application, toApplicant: $role === UserRole::Employer);
            }

            return $result['message'];
        });
    }

    public function markRead(int $applicationId, int $workspaceId, int $actorId, UserRole $role, int $throughId): void
    {
        $this->transaction->run($applicationId, function () use ($applicationId, $workspaceId, $actorId, $role, $throughId): void {
            $this->authorize($applicationId, $workspaceId, $role);
            if (! $this->messages->markRead($applicationId, $actorId, $throughId)) {
                throw new DomainException('Choose a message in this application.');
            }
        });
    }

    public function authorize(int $applicationId, int $workspaceId, UserRole $role): JobApplication
    {
        $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;
        if (! $application->canBeViewedBy($workspaceId, $role)) {
            throw new JobApplicationAccessDenied;
        }

        return $application;
    }
}
