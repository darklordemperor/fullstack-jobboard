<?php

namespace App\Domain\JobListings\Repositories;

interface CompanyFollowRepository
{
    /** @return list<array{id: int, name: string}> Only companies with a public page. */
    public function companies(int $jobseekerId): array;

    public function follow(int $jobseekerId, int $employerId): void;

    public function unfollow(int $jobseekerId, int $employerId): void;
}
