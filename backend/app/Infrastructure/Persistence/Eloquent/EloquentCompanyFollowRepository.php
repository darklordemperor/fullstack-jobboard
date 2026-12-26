<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\Repositories\CompanyFollowRepository;
use Illuminate\Support\Facades\DB;

final class EloquentCompanyFollowRepository implements CompanyFollowRepository
{
    public function companies(int $jobseekerId): array
    {
        return DB::table('company_follows as f')
            ->join('company_profiles as c', 'c.employer_id', '=', 'f.employer_id')
            ->join('users as u', 'u.id', '=', 'f.employer_id')
            ->where('f.user_id', $jobseekerId)->whereNull('u.suspended_at')
            ->orderBy('c.name')->orderBy('c.employer_id')->get(['c.employer_id', 'c.name'])
            ->map(static fn (object $company): array => ['id' => (int) $company->employer_id, 'name' => $company->name])->all();
    }

    public function follow(int $jobseekerId, int $employerId): void
    {
        DB::table('company_follows')->insertOrIgnore(['user_id' => $jobseekerId, 'employer_id' => $employerId, 'created_at' => now()]);
    }

    public function unfollow(int $jobseekerId, int $employerId): void
    {
        DB::table('company_follows')->where(['user_id' => $jobseekerId, 'employer_id' => $employerId])->delete();
    }
}
