<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Models\JobListing;
use Illuminate\Support\Facades\DB;

final class CandidateOrganizer
{
    public function visit(int $user, int $id): void
    {
        abort_unless(JobListing::query()->acceptingApplications()->whereKey($id)->exists(), 404);
        DB::transaction(function () use ($user, $id) {
            DB::table('users')->where('id', $user)->lockForUpdate()->first();
            DB::table('recent_views')->upsert([['user_id' => $user, 'job_listing_id' => $id, 'seen_at' => now()->format('Y-m-d H:i:s.u')]], ['user_id', 'job_listing_id'], ['seen_at']);
            $views = DB::table('recent_views')->where('user_id', $user);
            $keep = (clone $views)->latest('seen_at')->orderByDesc('job_listing_id')->limit(30)->pluck('job_listing_id');
            $views->whereNotIn('job_listing_id', $keep)->delete();
        });
    }

    public function recent(int $user): array
    {
        $active = JobListing::query()->acceptingApplications()->select('id');

        return DB::table('recent_views as v')->join('job_listings as j', 'v.job_listing_id', '=', 'j.id')->where('v.user_id', $user)->whereNull('j.moderation_hidden_at')->whereIn('j.status', ['published', 'closed'])->latest('v.seen_at')->select('j.id', 'j.title')->selectSub($active->whereColumn('job_listings.id', 'j.id'), 'active')->get()->map(fn ($r) => ['id' => $r->id, 'title' => $r->title, 'active' => (bool) $r->active])->all();
    }

    public function forget(int $user, ?int $id): void
    {
        DB::table('recent_views')->where('user_id', $user)->when($id !== null, fn ($q) => $q->where('job_listing_id', $id))->delete();
    }

    public function notes(int $user): array
    {
        return DB::table('saved_job_listings as s')->join('job_listings as j', 's.job_listing_id', '=', 'j.id')->where('s.user_id', $user)->whereNull('j.moderation_hidden_at')->whereIn('j.status', ['published', 'closed'])->latest('s.id')->get(['j.id', 'j.title', 's.priority', 's.note'])->all();
    }

    public function updateNote(int $user, int $listing, array $data): void
    {
        $row = DB::table('saved_job_listings')->where(['user_id' => $user, 'job_listing_id' => $listing]);
        abort_unless($row->exists(), 404);
        $row->update($data);
    }
}
