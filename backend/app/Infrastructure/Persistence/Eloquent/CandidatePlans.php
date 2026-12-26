<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Iterator;

final readonly class CandidatePlans
{
    public function __construct(private CandidateProgress $progress) {}

    /** @return Collection<int, object> */
    public function pendingOffers(int $candidate): Collection
    {
        return DB::table('job_offers as o')->join('job_applications as a', 'a.id', '=', 'o.job_application_id')
            ->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')->join('users as u', 'u.id', '=', 'j.employer_id')
            ->where('a.applicant_id', $candidate)->where('o.status', 'pending')
            ->where(fn ($q) => $q->whereNull('o.expires_at')->orWhere('o.expires_at', '>', now('UTC')))
            ->orderBy('o.expires_at')->get(['a.id', 'j.title', 'u.name as company', 'o.terms', 'j.work_mode as mode', 'j.location', 'j.salary_minimum as minimum', 'j.salary_maximum as maximum', 'j.currency', 'o.expires_at as deadline'])
            ->each(function (object $offer): void {
                if ($offer->deadline) {
                    $offer->deadline = CarbonImmutable::parse($offer->deadline, 'UTC')->toISOString();
                }
            });
    }

    /** @param array{target: int, notify: bool} $goal */
    public function saveGoal(int $candidate, array $goal): void
    {
        DB::table('application_goals')->upsert([['user_id' => $candidate, ...$goal]], ['user_id'], ['target', 'notify']);
    }

    public function goal(int $candidate): array
    {
        $goal = DB::table('application_goals')->where('user_id', $candidate)->first();

        return ['target' => $goal?->target, 'notify' => (bool) ($goal?->notify ?? false), 'weeks' => $this->progress->weeks($candidate)];
    }

    public function preferences(int $candidate): array
    {
        $row = DB::table('planning_preferences')->where('user_id', $candidate)->first();

        return ['version' => $row?->version ?? 0, 'calendar' => json_decode($row?->calendar ?? 'null', true), 'weights' => json_decode($row?->weights ?? 'null', true)];
    }

    /**
     * Returns false when another request changed the preferences first.
     *
     * @param  'weights'|'calendar'  $key
     */
    public function savePreference(int $candidate, string $key, array $value, int $version): bool
    {
        $fields = [$key => json_encode($value, JSON_THROW_ON_ERROR), 'version' => $version + 1];
        $query = DB::table('planning_preferences');
        $changed = $version === 0
            ? $query->insertOrIgnore(['user_id' => $candidate] + $fields)
            : $query->where(['user_id' => $candidate, 'version' => $version])->update($fields);

        return $changed === 1;
    }

    /** @return array<string, Iterator> Rows are read in batches while the export is streamed. */
    public function organizerExport(int $candidate): array
    {
        $rows = static fn (string $table, array $columns, string $order = 'job_listing_id') => DB::table($table)->where('user_id', $candidate)->select($columns)->orderBy($order)->lazy(200)->getIterator();

        return [
            'bookmarks' => $rows('saved_job_listings', ['job_listing_id', 'note', 'priority']),
            'recent' => $rows('recent_views', ['job_listing_id', 'seen_at']),
            'dismissed' => $rows('dismissed_recommendations', ['job_listing_id']),
            'followedCompanies' => $rows('company_follows', ['employer_id', 'created_at'], 'id'),
            'deferrals' => $rows('notification_deferrals', ['notice', 'channel', 'resume_at', 'processed_at', 'outcome'], 'id'),
        ];
    }
}
