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

        return ['current' => $this->period($owner, $start, $until, $filters), 'previous' => $this->period($owner, $previous, $start, $filters), 'listings' => DB::table('job_listings')->where('employer_id', $owner)->orderBy('title')->orderBy('id')->get(['id', 'title'])->all()];
    }

    private function period(int $owner, CarbonImmutable $start, CarbonImmutable $until, array $filters): array
    {
        $rows = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
            ->leftJoin('users as u', 'u.id', '=', 'a.assigned_recruiter_id')
            ->where('j.employer_id', $owner)->where('a.created_at', '>=', $start->utc())->where('a.created_at', '<', $until->utc())
            ->when(isset($filters['listing']), fn ($q) => $q->where('j.id', $filters['listing']))->select('a.id', 'j.title', 'a.status', 'a.created_at', 'a.status_changed_at', 'a.source', 'a.assigned_recruiter_id', 'u.name')
            ->selectSub(DB::table('interviews')->whereColumn('job_application_id', 'a.id')->where('status', 'completed')->selectRaw('min(scheduled_at)'), 'interview')
            ->selectSub(DB::table('job_offers')->whereColumn('job_application_id', 'a.id')->selectRaw('max(sent_at)'), 'offer')
            ->selectSub(DB::table('job_offers')->whereColumn('job_application_id', 'a.id')->where('status', 'accepted')->selectRaw('count(*)'), 'accepted');
        $applications = $hires = $timed = $seconds = $interviewed = $converted = $offered = $accepted = 0;
        $page = (int) ($filters['page'] ?? 1);
        $details = [];
        $sources = $recruiters = $stages = [];
        $now = CarbonImmutable::now('UTC');
        foreach ($rows->lazyById(500, 'a.id', 'id') as $row) {
            $recruiter = $row->assigned_recruiter_id ? $row->name.' #'.$row->assigned_recruiter_id : 'Unassigned';
            $source = $row->source ?? 'untracked';
            if (($filters['stage'] ?? $row->status) !== $row->status || ($filters['source'] ?? $source) !== $source || ($filters['recruiter'] ?? $recruiter) !== $recruiter) {
                continue;
            }
            if (intdiv($applications, 20) === $page - 1) {
                $details[] = ['id' => $row->id, 'title' => $row->title, 'stage' => $row->status, 'source' => $source, 'recruiter' => $recruiter];
            }
            $applications++;
            $hired = $row->status === 'hired';
            $hires += (int) $hired;
            $interviewed += (int) ($row->interview !== null);
            $converted += (int) ($row->interview !== null && $row->offer !== null && $row->offer >= $row->interview);
            $offered += (int) ($row->offer !== null);
            $accepted += (int) ($row->accepted > 0);
            $created = CarbonImmutable::parse($row->created_at, 'UTC');
            $entered = CarbonImmutable::parse($row->status_changed_at ?? $row->created_at, 'UTC');
            if ($hired && $row->status_changed_at && $entered >= $created) {
                $seconds += $created->diffInSeconds($entered);
                $timed++;
            }
            $active = in_array($row->status, RecruitingSlaReminders::STAGES, true);
            $this->add($sources, $row->source ?? 'untracked', $hired, $active);
            $this->add($recruiters, $recruiter, $hired, $active);
            if ($active) {
                $stages[$row->status] ??= ['name' => $row->status, 'count' => 0, 'oldestDays' => 0];
                $stages[$row->status]['count']++;
                $stages[$row->status]['oldestDays'] = max($stages[$row->status]['oldestDays'], (int) $entered->diffInDays($now));
            }
        }

        return ['items' => $details, 'page' => $page, 'lastPage' => max(1, (int) ceil($applications / 20)), 'from' => $start->toDateString(), 'to' => $until->subDay()->toDateString(),
            'applications' => $applications, 'hires' => $hires, 'interviewed' => $interviewed, 'offers' => $offered, 'accepted' => $accepted,
            'hireRate' => self::rate($hires, $applications), 'interviewRate' => self::rate($converted, $interviewed), 'acceptanceRate' => self::rate($accepted, $offered),
            'daysToHire' => $timed ? round($seconds / $timed / 86400, 1) : null,
            'sources' => array_values($sources), 'recruiters' => array_values($recruiters), 'stages' => array_values($stages)];
    }

    private function add(array &$group, string $name, bool $hire, bool $active): void
    {
        $group[$name] ??= ['name' => $name, 'applications' => 0, 'hires' => 0, 'active' => 0];
        $group[$name]['applications']++;
        $group[$name]['hires'] += (int) $hire;
        $group[$name]['active'] += (int) $active;
    }

    private static function rate(int $value, int $total): ?float
    {
        return $total ? round(100 * $value / $total, 1) : null;
    }
}
