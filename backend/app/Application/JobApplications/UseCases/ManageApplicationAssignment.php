<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use DomainException;

final readonly class ManageApplicationAssignment
{
    public function __construct(
        private JobApplicationRepository $applications,
        private RecruitingTeamRepository $teams,
    ) {}

    /** @return list<array{id: int, name: string}> */
    public function assignees(int $ownerId): array
    {
        return $this->teams->applicationAssignees($ownerId);
    }

    public function assign(int $applicationId, int $ownerId, int $actorId, ?int $recruiterId): void
    {
        if ($recruiterId !== null && $this->teams->applicationAssignees($ownerId, $recruiterId, lock: true) === []) {
            throw new DomainException('Choose an active recruiter who can manage applications in this workspace.');
        }

        if (! $this->applications->assignRecruiter($applicationId, $ownerId, $actorId, $recruiterId)) {
            throw new JobApplicationNotFound;
        }
    }
}
