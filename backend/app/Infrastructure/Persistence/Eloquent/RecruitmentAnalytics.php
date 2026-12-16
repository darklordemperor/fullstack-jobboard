<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class RecruitmentAnalytics
{
    public function compare(int $owner, CarbonImmutable $start, CarbonImmutable $end, array $filters = []): array
    {
        $until = $end->addDay();
        $previous = $start->subDays((int) $start->diffInDays($until));

        return ['current' => $this->period($owner, $start, $until, $filters), 'previous' => $this->period($owner, $previous, $start, $filters), 'listings' => isset($filters['listing']) ? DB::table('job_listings')->where('employer_id', $owner)->where('id', $filters['listing'])->get(['id', 'title'])->all() : []];
    }

    private function period(int $owner, CarbonImmutable $start, CarbonImmutable $until, array $filters): array
    {
        $rows = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
            ->when(isset($filters['recruiter']), fn ($q) => $q->leftJoin('users as u', 'u.id', '=', 'a.assigned_recruiter_id'))
            ->where('j.employer_id', $owner)->where('a.created_at', '>=', $start->utc())->where('a.created_at', '<', $until->utc())
            ->when(isset($filters['listing']), fn ($q) => $q->where('j.id', $filters['listing']));
        $mysql = DB::connection()->getDriverName() === 'mysql';
        $source = ($mysql ? 'binary ' : '')."coalesce(a.source,'untracked')";
        $recruiter = $mysql ? "if(a.assigned_recruiter_id is null,'Unassigned',concat(coalesce(u.name,''),' #',a.assigned_recruiter_id))" : "case when a.assigned_recruiter_id is null then 'Unassigned' else coalesce(u.name,'') || ' #' || a.assigned_recruiter_id end";
        foreach (['recruiter' => $recruiter, 'source' => $source, 'stage' => 'a.status'] as $key => $expr) {
            if (isset($filters[$key])) {
                $rows->whereRaw(($mysql && $key !== 'source' ? 'binary ' : '').$expr.' = ?', [$filters[$key]]);
            }
        }
        $page = (int) ($filters['page'] ?? 1);

        $ids = clone $rows;
        if (! isset($filters['recruiter'])) {
            $rows->leftJoin('users as u', 'u.id', '=', 'a.assigned_recruiter_id');
        }
        $detailsQuery = clone $rows;
        $interviews = DB::table('interviews')->where('status', 'completed')->groupBy('job_application_id')->selectRaw('job_application_id,min(scheduled_at) as first_interview');
        $offers = DB::table('job_offers')->groupBy('job_application_id')->selectRaw("job_application_id,max(sent_at) as last_offer,max(case when status='accepted' then 1 else 0 end) as accepted");
        $elapsed = match (DB::getDriverName()) {
            'mysql' => 'timestampdiff(second,a.created_at,a.status_changed_at)',
            'pgsql' => 'extract(epoch from (a.status_changed_at-a.created_at))',
            default => '(julianday(a.status_changed_at)-julianday(a.created_at))*86400',
        };
        $groups = $rows->leftJoinSub($interviews, 'i', 'i.job_application_id', '=', 'a.id')->leftJoinSub($offers, 'o', 'o.job_application_id', '=', 'a.id')
            ->selectRaw("$source as origin,$recruiter as recruiter,a.status,count(*) as n,min(coalesce(a.status_changed_at,a.created_at)) as oldest,
count(i.first_interview) as interviewed,count(o.last_offer) as offered,
sum(case when o.last_offer>=i.first_interview then 1 else 0 end) as converted,
sum(coalesce(o.accepted,0)) as accepted,
sum(case when a.status_changed_at>=a.created_at then $elapsed else 0 end) as elapsed_seconds,
sum(case when a.status_changed_at>=a.created_at then 1 else 0 end) as timed")
            ->groupByRaw("a.status,$source,$recruiter")->orderByRaw('min(a.id)')->get();
        $applications = $hires = $timed = $seconds = $interviewed = $converted = $offered = $accepted = 0;
        $sources = $recruiters = $stages = [];
        $now = CarbonImmutable::now('UTC');
        foreach ($groups as $row) {
            $count = (int) $row->n;
            $applications += $count;
            $hired = $row->status === 'hired';
            $active = in_array($row->status, RecruitingSlaReminders::STAGES, true);
            $interviewed += (int) $row->interviewed;
            $converted += (int) $row->converted;
            $offered += (int) $row->offered;
            $accepted += (int) $row->accepted;
            if ($hired) {
                $hires += $count;
                $timed += (int) $row->timed;
                $seconds += (float) $row->elapsed_seconds;
            }
            $this->add($sources, $row->origin, $hired, $active, $count);
            $this->add($recruiters, $row->recruiter, $hired, $active, $count);
            if ($active) {
                $stages[$row->status] ??= ['name' => $row->status, 'count' => 0, 'oldestDays' => 0];
                $stages[$row->status]['count'] += $count;
                $stages[$row->status]['oldestDays'] = max($stages[$row->status]['oldestDays'], (int) CarbonImmutable::parse($row->oldest, 'UTC')->diffInDays($now));
            }
        }

        // Avoid sorting wide joined rows. Resolve the selected page of IDs before loading names.
        $details = [];
        if (($page - 1) * 20 < $applications) {
            $ids = $ids->select('a.id')->orderBy('a.created_at')->orderBy('a.id')->forPage($page, 20);
            $details = $detailsQuery->joinSub($ids, 'page_ids', 'page_ids.id', '=', 'a.id')->selectRaw("a.id,j.title,a.status as stage,$source as source,$recruiter as recruiter")->orderBy('a.created_at')->orderBy('a.id')->get()->all();
        }

        return ['items' => $details, 'page' => $page, 'lastPage' => max(1, (int) ceil($applications / 20)), 'from' => $start->toDateString(), 'to' => $until->subDay()->toDateString(),
            'applications' => $applications, 'hires' => $hires, 'interviewed' => $interviewed, 'offers' => $offered, 'accepted' => $accepted,
            'hireRate' => self::rate($hires, $applications), 'interviewRate' => self::rate($converted, $interviewed), 'acceptanceRate' => self::rate($accepted, $offered),
            'daysToHire' => $timed ? round($seconds / $timed / 86400, 1) : null,
            'sources' => array_values($sources), 'recruiters' => array_values($recruiters), 'stages' => array_values($stages)];
    }

    private function add(array &$group, string $name, bool $hire, bool $active, int $count): void
    {
        $group[$name] ??= ['name' => $name, 'applications' => 0, 'hires' => 0, 'active' => 0];
        $group[$name]['applications'] += $count;
        $group[$name]['hires'] += $hire ? $count : 0;
        $group[$name]['active'] += $active ? $count : 0;
    }

    private static function rate(int $value, int $total): ?float
    {
        return $total ? round(100 * $value / $total, 1) : null;
    }

    public function listings(int $owner, string $text, int $page): array
    {
        $query = DB::table('job_listings')->where('employer_id', $owner);
        if ($text !== '') {
            $escaped = strtr($text, ['!' => '!!', '%' => '!%', '_' => '!_']);
            $query->whereRaw("title LIKE ? ESCAPE '!'", ['%'.$escaped.'%']);
        }
        $result = $query->orderBy('title')->orderBy('id')->simplePaginate(15, ['id', 'title'], 'page', $page);

        return ['items' => $result->items(), 'page' => $page, 'more' => $result->hasMorePages()];
    }
}
