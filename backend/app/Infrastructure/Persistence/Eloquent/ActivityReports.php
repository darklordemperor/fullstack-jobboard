<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** Reads activity as totals. Nothing here returns who viewed or searched for a job. */
final class ActivityReports
{
    private const array REPLIES = ['application_reviewing', 'application_shortlisted', 'application_rejected', 'application_hired', 'interview_scheduled'];

    /**
     * Both dates are included and are Bangkok days.
     *
     * @return array<string, mixed>
     */
    public function platform(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $until = $to->addDay();
        $before = $from->subDays((int) $from->diffInDays($until));
        $counts = $this->countsPerDay($before, $until);
        $since = $this->countedSince();

        $days = [];
        for ($day = $from; $day < $until; $day = $day->addDay()) {
            $date = $day->toDateString();
            $days[] = ['day' => $date, ...array_map(
                static fn (array $metrics): array => array_map(static fn (array $perDay): int => $perDay[$date] ?? 0, $metrics), $counts,
            )];
        }

        return [
            'from' => $from->toDateString(), 'to' => $to->toDateString(), 'countedSince' => $since,
            'totals' => $this->totals($counts, $from, $until, $since),
            'previous' => $this->totals($counts, $before, $from, $since),
            'days' => $days,
        ];
    }

    /** @return array<string, mixed> */
    public function jobViews(int $owner, CarbonImmutable $from, CarbonImmutable $to, int $page): array
    {
        $since = $this->countedSince();
        $listings = DB::table('job_listings')->where('employer_id', $owner)->select('id');
        $views = DB::table('job_view_totals')->whereIn('job_listing_id', $listings)
            ->whereBetween('day', [$from->toDateString(), $to->toDateString()])
            ->groupBy('job_listing_id')->selectRaw('job_listing_id, sum(views) as views');
        // Earlier applications have no views to compare with.
        $start = $since === null ? $from : $from->max(CarbonImmutable::parse($since, ActivityCounters::TIME_ZONE));
        $applications = DB::table('job_applications')->whereIn('job_listing_id', $listings)
            ->where('created_at', '>=', $start->utc())->where('created_at', '<', $to->addDay()->utc())
            ->groupBy('job_listing_id')->selectRaw('job_listing_id, count(*) as applications');
        $totals = [
            (int) DB::query()->fromSub($views, 'v')->sum('views'),
            (int) DB::query()->fromSub($applications, 'a')->sum('applications'),
        ];
        $rows = DB::table('job_listings as j')->where('j.employer_id', $owner)
            ->leftJoinSub($views, 'v', 'v.job_listing_id', '=', 'j.id')->leftJoinSub($applications, 'a', 'a.job_listing_id', '=', 'j.id')
            ->where(fn (Builder $query) => $query->whereNotNull('v.views')->orWhereNotNull('a.applications'))
            ->selectRaw('j.id, j.title, coalesce(v.views, 0) as views, coalesce(a.applications, 0) as applications')
            ->orderByRaw('coalesce(v.views, 0) desc')->orderBy('j.id')->paginate(20, page: $page);

        return [
            'from' => $from->toDateString(), 'to' => $to->toDateString(), 'countedSince' => $since,
            'views' => $totals[0], 'applications' => $totals[1], 'rate' => self::rate($totals[1], $totals[0]),
            'items' => $rows->getCollection()->map(static fn (object $row): array => [
                'id' => (int) $row->id, 'title' => $row->title, 'views' => (int) $row->views, 'applications' => (int) $row->applications,
                'rate' => self::rate((int) $row->applications, (int) $row->views),
            ])->all(),
            'page' => $rows->currentPage(), 'lastPage' => $rows->lastPage(),
        ];
    }

    /**
     * What became of the applications one jobseeker sent in the last days.
     *
     * @return array<string, int|float|null>
     */
    public function forCandidate(int $candidate, int $days): array
    {
        $since = CarbonImmutable::now('UTC')->subDays($days);
        $applications = DB::table('job_applications as a')->where('a.applicant_id', $candidate)->where('a.created_at', '>=', $since)
            ->leftJoinSub($this->firstReplies($candidate), 'r', 'r.job_application_id', '=', 'a.id')
            ->select('a.id', 'a.status', 'a.created_at', 'r.replied_at')->get();
        $replied = $applications->whereNotNull('replied_at');
        $with = static fn (string $table): int => DB::table($table)->whereIn('job_application_id', $applications->pluck('id'))
            ->when($table === 'interviews', fn (Builder $query) => $query->where('status', '!=', 'cancelled'))
            ->distinct()->count('job_application_id');

        return [
            'days' => $days,
            'savedJobs' => DB::table('saved_job_listings')->where('user_id', $candidate)->where('created_at', '>=', $since)->count(),
            'applications' => $applications->count(),
            'replied' => $replied->count(),
            'daysToReply' => $replied->isEmpty() ? null : round($replied->avg(static fn (object $row): float => max(0, CarbonImmutable::parse($row->created_at, 'UTC')
                ->diffInSeconds(CarbonImmutable::parse($row->replied_at, 'UTC'))) / 86400), 1),
            'interviews' => $with('interviews'),
            'offers' => $with('job_offers'),
            'hires' => $applications->where('status', 'hired')->count(),
        ];
    }

    private static function rate(int $applications, int $views): ?float
    {
        return $views > 0 ? round(100 * $applications / $views, 1) : null;
    }

    private function countedSince(): ?string
    {
        $first = array_filter([DB::table('activity_totals')->min('day'), DB::table('job_view_totals')->min('day')]);

        return $first === [] ? null : substr(min($first), 0, 10);
    }

    /** @return array<string, array<string, array<string, int>>> role, then metric, then day */
    private function countsPerDay(CarbonImmutable $from, CarbonImmutable $until): array
    {
        $timed = function (Builder $query, string $column) use ($from, $until): array {
            $day = match (DB::getDriverName()) {
                'mysql' => "date_format(date_add($column, interval 7 hour), '%Y-%m-%d')",
                'pgsql' => "to_char($column + interval '7 hours', 'YYYY-MM-DD')",
                default => "date($column, '+7 hours')",
            };

            return $query->where($column, '>=', $from->utc())->where($column, '<', $until->utc())
                ->selectRaw("$day as day, count(*) as total")->groupByRaw($day)->pluck('total', 'day')->map(static fn (mixed $total): int => (int) $total)->all();
        };
        $stored = static fn (Builder $query, string $column): array => $query
            ->where('day', '>=', $from->toDateString())->where('day', '<', $until->toDateString())
            ->selectRaw("day, sum($column) as total")->groupBy('day')->get()
            ->mapWithKeys(static fn (object $row): array => [substr($row->day, 0, 10) => (int) $row->total])->all();
        $signUps = static fn (string $role): array => $timed(DB::table('users')->where('role', $role), 'created_at');
        $active = static fn (string $role): array => $stored(DB::table('activity_totals')->where('role', $role), 'active_accounts');

        return [
            'jobseeker' => [
                'signUps' => $signUps('jobseeker'),
                'active' => $active('jobseeker'),
                'jobViews' => $stored(DB::table('job_view_totals'), 'views'),
                'savedJobs' => $timed(DB::table('saved_job_listings'), 'created_at'),
                'applications' => $timed(DB::table('job_applications'), 'created_at'),
            ],
            'employer' => [
                'signUps' => $signUps('employer'),
                'active' => $active('employer'),
                'publishedJobs' => $timed(DB::table('job_listings'), 'published_at'),
                'firstReplies' => $timed(DB::query()->fromSub($this->firstReplies(), 'r'), 'replied_at'),
                'interviews' => $timed(DB::table('interviews'), 'created_at'),
                'offers' => $timed(DB::table('job_offers'), 'sent_at'),
                'hires' => $timed(DB::table('job_applications')->where('status', 'hired'), 'status_changed_at'),
            ],
        ];
    }

    /**
     * Daily numbers of active accounts must not be added up, because one account is active on many days.
     *
     * @param  array<string, array<string, array<string, int>>>  $counts
     * @return array<string, array<string, int|float|null>>
     */
    private function totals(array $counts, CarbonImmutable $from, CarbonImmutable $until, ?string $since): array
    {
        $first = $from->toDateString();
        $last = $until->toDateString();
        $counted = $since === null ? 0 : (int) max(0, $from->max(CarbonImmutable::parse($since, ActivityCounters::TIME_ZONE))
            ->diffInDays($until->min(CarbonImmutable::parse(ActivityCounters::today(), ActivityCounters::TIME_ZONE)->addDay())));
        $sum = static fn (array $perDay): int => array_sum(array_filter(
            $perDay, static fn (string $day): bool => $day >= $first && $day < $last, ARRAY_FILTER_USE_KEY,
        ));

        return array_map(static function (array $metrics) use ($sum, $counted): array {
            $totals = array_map($sum, $metrics);
            $totals['active'] = $counted > 0 ? round($totals['active'] / $counted, 1) : null;
            if (isset($totals['jobViews']) && $counted === 0) {
                $totals['jobViews'] = null;
            }

            return $totals;
        }, $counts);
    }

    /** The first time an employer moved an application on, planned an interview or wrote a message. */
    private function firstReplies(?int $candidate = null): Builder
    {
        $own = static fn (Builder $query): Builder => $query->where('a.applicant_id', $candidate);
        $moves = DB::table('job_application_timeline_events as e')->whereIn('e.type', self::REPLIES)
            ->when($candidate !== null, fn (Builder $query) => $own($query->join('job_applications as a', 'a.id', '=', 'e.job_application_id')))
            ->select('e.job_application_id', 'e.occurred_at as at');
        $messages = DB::table('application_messages as m')->where('m.author_role', 'employer')
            ->when($candidate !== null, fn (Builder $query) => $own($query->join('job_applications as a', 'a.id', '=', 'm.job_application_id')))
            ->select('m.job_application_id', 'm.created_at as at');

        return DB::query()->fromSub($moves->unionAll($messages), 'replies')
            ->groupBy('job_application_id')->selectRaw('job_application_id, min(at) as replied_at');
    }
}
