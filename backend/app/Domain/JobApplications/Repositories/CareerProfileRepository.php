<?php

namespace App\Domain\JobApplications\Repositories;

use App\Domain\JobApplications\ValueObjects\CareerProfile;

interface CareerProfileRepository
{
    public function find(int $jobseekerId): ?CareerProfile;

    public function save(int $jobseekerId, CareerProfile $profile): void;
}
