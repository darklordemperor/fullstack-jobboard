<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class SlaTrends
{
    private const ACTIVE = ['submitted', 'reviewing', 'shortlisted'];

    public function report(int $owner, array $filters): array
    {
        $limits = DB::table('stage_limit_history')->where('employer_id', $owner)->orderByDesc('effective_at')->orderByDesc('id')->get()->map(fn ($row) => [CarbonImmutable::parse($row->effective_at, 'UTC'), json_decode($row->days, true)]);
        $events = DB::table('job_application_timeline_events as event')
            ->join('job_applications as a', 'a.id', '=', 'event.job_application_id')
            ->join('job_listings as listing', 'listing.id', '=', 'a.job_listing_id')
            ->leftJoin('users as recruiter', 'recruiter.id', '=', 'a.assigned_recruiter_id')
            ->leftJoin('application_stage_owners as snapshot', 'snapshot.event_id', '=', 'event.id')
            ->leftJoin('users as historical', 'historical.id', '=', 'snapshot.recruiter_id')
            ->where('listing.employer_id', $owner)
            ->when($filters['listing'] ?? null, fn ($q, $id) => $q->where('listing.id', $id))
            ->when($filters['recruiter'] ?? null, fn ($q, $id) => $q->where('recruiter.id', $id))
            ->whereIn('event.type', array_map(fn ($stage) => 'application_'.$stage, [...self::ACTIVE, 'hired', 'withdrawn', 'rejected']))
            ->orderBy('a.id')->orderBy('event.occurred_at')->orderBy('event.id')
            ->select('a.id', 'event.type', 'event.occurred_at', 'recruiter.name', 'recruiter.id as recruiter', 'snapshot.event_id', 'snapshot.recruiter_id', 'historical.name as historical')->cursor();
        $groups = [];
        $previous = null;
        foreach ($events as $event) {
            if ($event->id === $previous?->id) {
                if ($event->type === $previous->type) {
                    continue;
                }
                $this->record($groups, $previous, $event, $limits, $filters['period']);
            }
            $previous = $event;
        }
        krsort($groups);

        return ['rows' => array_map($this->summary(...), array_values($groups))];
    }

    private function record(array &$groups, object $entry, object $exit, $limits, string $period): void
    {
        $stage = substr($entry->type, 12);
        if (! in_array($stage, self::ACTIVE, true)) {
            return;
        }
        $start = CarbonImmutable::parse($entry->occurred_at, 'UTC');
        $local = $start->setTimezone('Asia/Bangkok');
        $bucket = $period === 'week' ? $local->startOfWeek(1)->toDateString() : $local->format('Y-m');
        $key = $bucket.':'.$entry->recruiter.':'.$stage.':'.($entry->event_id === null ? 'missing' : $entry->recruiter_id);
        $row = $groups[$key] ?? ['entryRecorded' => $entry->event_id !== null, 'entryRecruiterId' => $entry->recruiter_id, 'entryRecruiter' => $entry->historical, 'period' => $bucket, 'recruiter' => $entry->name, 'recruiterId' => $entry->recruiter, 'stage' => $stage, 'completed' => 0, 'totalSeconds' => 0, 'delayed' => 0, 'unknown' => 0];
        $seconds = $start->diffInSeconds(CarbonImmutable::parse($exit->occurred_at, 'UTC'));
        $days = $limits->first(fn ($rule) => $rule[0] <= $start)[1][$stage] ?? null;
        $row['completed']++;
        $row['totalSeconds'] += $seconds;
        $row['unknown'] += (int) ($days === null);
        $row['delayed'] += (int) ($days !== null && $seconds > $days * 86400);
        $groups[$key] = $row;
    }

    private function summary(array $row): array
    {
        $known = $row['completed'] - $row['unknown'];
        $row['compliance'] = $known ? round(100 * ($known - $row['delayed']) / $known, 1) : null;
        $row['hours'] = round($row['totalSeconds'] / 3600 / $row['completed'], 2);
        unset($row['totalSeconds']);

        return $row;
    }
}
