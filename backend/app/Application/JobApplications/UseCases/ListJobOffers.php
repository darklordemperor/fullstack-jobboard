<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobApplications\ValueObjects\JobOfferPage;

final readonly class ListJobOffers
{
    public function __construct(private JobApplicationRepository $applications) {}

    public function execute(int $applicationId, int $requesterId, UserRole $role, int $page, int $perPage): JobOfferPage
    {
        $application = $this->applications->findById($applicationId) ?? throw new JobApplicationNotFound;
        if (! $application->canBeViewedBy($requesterId, $role)) {
            throw new JobApplicationAccessDenied;
        }

        return $this->applications->listOffers($applicationId, $page, $perPage);
    }
}
