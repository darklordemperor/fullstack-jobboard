<?php

namespace App\Domain\JobApplications\Repositories;

use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobApplications\ValueObjects\JobApplicationPage;
use App\Domain\JobApplications\ValueObjects\JobApplicationStatusCounts;
use App\Domain\JobApplications\ValueObjects\JobOfferPage;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;

interface JobApplicationRepository
{
    public function existsForApplicantAndJob(int $applicantId, int $jobListingId): bool;

    public function create(
        int $jobListingId,
        int $applicantId,
        string $coverLetter,
        ?ResumeAttachment $resume,
        ?CareerProfile $careerProfile = null,
        array $screeningResponses = [],
        ?string $source = null,
    ): JobApplication;

    public function searchByEmployerJob(
        int $employerId,
        int $jobListingId,
        ?JobApplicationStatus $status,
        int $page,
        int $perPage,
        ?string $search = null,
        ?int $assignedRecruiterId = null,
    ): JobApplicationPage;

    public function statusCountsByEmployerJob(int $employerId, int $jobListingId, ?int $assignedRecruiterId = null): JobApplicationStatusCounts;

    public function assignRecruiter(int $applicationId, int $employerId, int $actorId, ?int $recruiterId, string $reason = 'manual'): bool;

    /**
     * Assigns many applications with a few queries. The caller must already hold their locks and have checked the recruiters.
     *
     * @param  array<int, int>  $recruiters  recruiter ID by application ID
     */
    public function assignRecruiters(array $recruiters, int $employerId, int $actorId, string $reason): bool;

    public function searchByApplicant(
        int $applicantId,
        ?JobApplicationStatus $status,
        int $page,
        int $perPage,
        ?int $jobListingId = null,
        ?string $search = null,
    ): JobApplicationPage;

    public function statusCountsByApplicant(int $applicantId): JobApplicationStatusCounts;

    public function findById(int $id): ?JobApplication;

    public function listOffers(int $applicationId, int $page, int $perPage): JobOfferPage;

    public function save(JobApplication $application): JobApplication;
}
