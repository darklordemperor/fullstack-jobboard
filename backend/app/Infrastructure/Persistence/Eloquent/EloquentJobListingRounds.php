<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\Repositories\JobListingRounds;
use App\Models\JobListing;

final class EloquentJobListingRounds implements JobListingRounds
{
    public function history(int $employer, int $listing): array
    {
        $root = JobListing::query()->whereKey($listing)->value('round_root_id') ?? $listing;

        return JobListing::query()->where('employer_id', $employer)
            ->where(fn ($query) => $query->whereKey($root)->orWhere('round_root_id', $root))
            ->select(['id', 'title', 'status', 'application_deadline', 'previous_round_id'])
            ->withCount(['applications', 'applications as accepted_applications_count' => static fn ($query) => $query->whereHas('offers', static fn ($offer) => $offer->where('status', 'accepted'))])
            ->orderBy('id')->get()->map(static fn (JobListing $job): array => [
                'id' => $job->id, 'title' => $job->title, 'status' => $job->status->value,
                'deadline' => $job->application_deadline, 'applications' => $job->applications_count,
                'accepted' => $job->accepted_applications_count,
            ])->all();
    }

    public function successor(int $listing): ?int
    {
        return JobListing::query()->where('previous_round_id', $listing)->value('id');
    }

    public function link(int $previous, int $next): void
    {
        $root = JobListing::query()->whereKey($previous)->value('round_root_id') ?? $previous;
        JobListing::query()->whereKey($next)->update(['round_root_id' => $root, 'previous_round_id' => $previous]);
    }
}
