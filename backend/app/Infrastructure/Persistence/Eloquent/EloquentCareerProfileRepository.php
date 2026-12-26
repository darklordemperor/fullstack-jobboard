<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\CareerProfileRepository;
use App\Domain\JobApplications\ValueObjects\CareerProfile;
use Illuminate\Support\Facades\DB;

final class EloquentCareerProfileRepository implements CareerProfileRepository
{
    public function find(int $jobseekerId): ?CareerProfile
    {
        $details = DB::table('career_profiles')->where('jobseeker_id', $jobseekerId)->value('details');

        return $details === null ? null : CareerProfile::fromArray(json_decode($details, true, flags: JSON_THROW_ON_ERROR));
    }

    public function save(int $jobseekerId, CareerProfile $profile): void
    {
        DB::table('career_profiles')->upsert([
            'jobseeker_id' => $jobseekerId,
            'details' => json_encode($profile->toArray(), JSON_THROW_ON_ERROR),
            'search_text' => $profile->searchText(),
        ], ['jobseeker_id'], ['details', 'search_text']);
    }
}
