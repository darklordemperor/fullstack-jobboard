<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Models\JobListing;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class CandidateOrganizer
{
    public function visit(int $user, int $id): void
    {
        abort_unless(JobListing::query()->acceptingApplications()->whereKey($id)->exists(), 404);
        DB::transaction(function () use ($user, $id) {
            if (! DB::table('users')->where('id', $user)->lockForUpdate()->value('track_recent')) {
                return;
            }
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
        return DB::table('saved_job_listings as s')->join('job_listings as j', 's.job_listing_id', '=', 'j.id')->where('s.user_id', $user)->whereNull('j.moderation_hidden_at')->whereIn('j.status', ['published', 'closed'])->latest('s.id')->get(['j.id', 'j.title', 's.priority', 's.note', 's.draft', 's.revision', 's.id as bookmark'])->map(function ($r) {
            $r->draft = $r->draft ? json_decode($r->draft, true, flags: JSON_THROW_ON_ERROR) : null;
            $r->version = $r->bookmark.'-'.$r->revision;
            unset($r->bookmark,$r->revision);

            return $r;
        })->all();
    }

    public function updateNote(int $user, int $listing, array $data): string
    {
        $row = DB::table('saved_job_listings')->where(['user_id' => $user, 'job_listing_id' => $listing]);
        $state = (clone $row)->first(['id', 'revision']);
        abort_unless($state, 404);
        abort_if($data['version'] !== $state->id.'-'.$state->revision, 409);
        $content = ['note' => $data['note'], 'priority' => $data['priority']];
        $values = match ($data['mode'] ?? 'save') {
            'draft' => ['draft' => json_encode($content, JSON_THROW_ON_ERROR)],
            'discard' => ['draft' => null],
            default => $content + ['draft' => null],
        };
        $changed = $row->where('id', $state->id)->where('revision', $state->revision)->update($values + ['revision' => $state->revision + 1]);
        abort_unless($changed, 409);

        return $state->id.'-'.($state->revision + 1);
    }

    public function calendar(int $user): array
    {
        $events = [];
        foreach (DeadlineReminders::bookmarks()->where('s.user_id', $user)->whereNotNull('j.application_deadline')->get(['j.id', 'j.title', 'j.application_deadline']) as $job) {
            $events[] = ['href' => '/jobseeker/browse/'.$job->id, 'key' => 'job-'.$job->id, 'kind' => 'Application deadline', 'title' => $job->title, 'start' => $job->application_deadline, 'minutes' => 0];
        }
        foreach (DeadlineReminders::offers()->where('a.applicant_id', $user)->where('o.status', 'pending')->where('o.expires_at', '>', now('UTC'))->get(['o.id', 'j.title', 'o.expires_at', 'o.job_application_id']) as $offer) {
            $events[] = ['href' => '/jobseeker/applications/'.$offer->job_application_id, 'key' => 'offer-'.$offer->id, 'kind' => 'Response deadline', 'title' => $offer->title, 'start' => CarbonImmutable::parse($offer->expires_at, 'UTC')->toIso8601String(), 'minutes' => 1];
        }
        foreach (DB::table('interviews as i')->join('job_applications as a', 'a.id', '=', 'i.job_application_id')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')->where('i.candidate_id', $user)->where('a.applicant_id', $user)->whereIn('i.status', ['scheduled', 'confirmed'])->where('i.scheduled_at', '>=', now('UTC'))->get(['i.id', 'j.title', 'i.scheduled_at', 'i.duration_minutes']) as $i) {
            $events[] = ['href' => '/jobseeker/interviews#interview-'.$i->id, 'key' => 'interview-'.$i->id, 'kind' => 'Interview', 'title' => $i->title, 'start' => CarbonImmutable::parse($i->scheduled_at, 'UTC')->toIso8601String(), 'minutes' => (int) $i->duration_minutes];
        }

        return $events;
    }
}
