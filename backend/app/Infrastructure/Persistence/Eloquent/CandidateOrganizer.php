<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Models\JobListing;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class CandidateOrganizer
{
    public function __construct(private readonly ActivityCounters $counters) {}

    public function visit(int $user, int $id): void
    {
        abort_unless(JobListing::query()->acceptingApplications()->whereKey($id)->exists(), 404);
        $firstToday = DB::transaction(function () use ($user, $id): bool {
            if (! DB::table('users')->where('id', $user)->lockForUpdate()->value('track_recent')) {
                return false;
            }
            $seen = DB::table('recent_views')->where(['user_id' => $user, 'job_listing_id' => $id])->value('seen_at');
            DB::table('recent_views')->upsert([['user_id' => $user, 'job_listing_id' => $id, 'seen_at' => now()->format('Y-m-d H:i:s.u')]], ['user_id', 'job_listing_id'], ['seen_at']);
            $views = DB::table('recent_views')->where('user_id', $user);
            $keep = (clone $views)->latest('seen_at')->orderByDesc('job_listing_id')->limit(30)->pluck('job_listing_id');
            $views->whereNotIn('job_listing_id', $keep)->delete();

            return $seen === null || CarbonImmutable::parse($seen, 'UTC')->setTimezone(ActivityCounters::TIME_ZONE)->toDateString() < ActivityCounters::today();
        });
        // Counted after the transaction, so a popular job is not locked while history is saved.
        if ($firstToday) {
            $this->counters->jobViewed($id);
        }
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

    public function activity(int $user, int $application, string $event): ?array
    {
        [$type,$id] = explode('-', $event);
        $owned = DB::table('job_applications')->where('id', $application)->where('applicant_id', $user)->select('id');
        if ($type === 'activity') {
            $record = DB::table('job_application_timeline_events as e')->join('interviews as i', 'i.id', '=', 'e.interview_id')->whereColumn('e.job_application_id', 'i.job_application_id')->whereIn('e.job_application_id', $owned)->where('i.candidate_id', $user)->where('e.id', $id)->where('e.type', 'like', 'interview_%')->first(['i.id', 'i.status', 'i.scheduled_at', 'i.location', 'i.duration_minutes']);

            return $record ? ['id' => $record->id, 'kind' => 'interview', 'status' => $record->status, 'time' => CarbonImmutable::parse($record->scheduled_at, 'UTC')->toIso8601String(), 'description' => $record->location, 'minutes' => $record->duration_minutes] : null;
        }
        $record = DB::table('job_offers')->whereIn('job_application_id', $owned)->where('id', $id)->whereNotNull('sent_at')->first(['id', 'status', 'terms', 'sent_at', 'expires_at']);
        if (! $record) {
            return null;
        }
        $status = $record->status === 'pending' && $record->expires_at && CarbonImmutable::parse($record->expires_at, 'UTC')->isPast() ? 'expired' : $record->status;

        return ['id' => $record->id, 'kind' => 'offer', 'status' => $status, 'time' => CarbonImmutable::parse($record->sent_at, 'UTC')->toIso8601String(), 'description' => $record->terms, 'minutes' => null];
    }
}
