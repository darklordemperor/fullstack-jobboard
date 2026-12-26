<?php

namespace App\Domain\JobApplications\Repositories;

use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobApplications\ValueObjects\OnlineResume;
use Closure;

interface CareerProfileRepository
{
    public function find(int $jobseekerId): ?CareerProfile;

    public function resume(int $jobseekerId): OnlineResume;

    /** @param Closure(OnlineResume): OnlineResume $change */
    public function change(int $jobseekerId, Closure $change): OnlineResume;

    /** The contents of a WebP picture. */
    public function photo(int $jobseekerId): ?string;

    public function savePhoto(int $jobseekerId, ?string $contents): void;
}
