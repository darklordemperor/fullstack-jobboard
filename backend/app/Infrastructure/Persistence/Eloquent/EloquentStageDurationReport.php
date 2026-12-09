<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\StageDurationReport;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class EloquentStageDurationReport implements StageDurationReport
{
    public function summary(int $owner, ?int $listing, ?string $from, ?string $to, ?string $stage, int $page): array
    {
        $cohort = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')->where('j.employer_id', $owner)
            ->when($listing, fn ($q) => $q->where('j.id', $listing))
            ->when($from, fn ($q) => $q->where('a.created_at', '>=', CarbonImmutable::parse($from, 'Asia/Bangkok')->utc()))
            ->when($to, fn ($q) => $q->where('a.created_at', '<', CarbonImmutable::parse($to, 'Asia/Bangkok')->addDay()->utc()));
        $durations = ['submitted' => [], 'reviewing' => [], 'shortlisted' => []];
        $waiting = $durations;
        $now = now('UTC')->timestamp;
        $lastId = null;
        $events = (clone $cohort)->join('job_application_timeline_events as e', 'e.job_application_id', '=', 'a.id')->whereIn('e.type', array_map(fn ($s) => 'application_'.$s, ['submitted', 'reviewing', 'shortlisted', 'hired', 'withdrawn', 'rejected']))
            ->orderBy('a.id')->orderBy('e.occurred_at')->orderBy('e.id')->select('a.id', 'e.type', 'e.occurred_at')->cursor();
        foreach ($events as $event) {
            $next = substr($event->type, 12);
            $time = CarbonImmutable::parse($event->occurred_at, 'UTC')->timestamp;
            if ($event->id === $lastId && $next === $previous) {
                continue;
            }
            if ($event->id === $lastId && isset($durations[$previous])) {
                $durations[$previous][] = max(0, $time - $start);
            }
            $lastId = $event->id;
            $previous = $next;
            $start = $time;
        }
        foreach ((clone $cohort)->whereIn('a.status', array_keys($waiting))->select('a.status', 'a.status_changed_at')->cursor() as $row) {
            $waiting[$row->status][] = max(0, $now - CarbonImmutable::parse($row->status_changed_at, 'UTC')->timestamp);
        }
        $rows = [];
        foreach ($durations as $name => $values) {
            $rows[] = ['stage' => $name, 'completed' => count($values), 'medianHours' => $this->hours($values), 'waiting' => count($waiting[$name]), 'waitingMedianHours' => $this->hours($waiting[$name])];
        }
        $items = $stage === null ? null : $cohort->join('users as u', 'u.id', '=', 'a.applicant_id')->where('a.status', $stage)->orderBy('a.status_changed_at')->orderBy('a.id')
            ->paginate(20, ['a.id', 'u.name', 'j.title'], page: $page);

        return ['stages' => $rows, 'applications' => $items?->items() ?? [], 'lastPage' => $items?->lastPage() ?? 1];
    }

    private function hours(array $values): ?float
    {
        if ($values === []) {
            return null;
        }
        sort($values, SORT_NUMERIC);
        $n = count($values);

        return round(($values[intdiv($n - 1, 2)] + $values[intdiv($n, 2)]) / 7200, 2);
    }
}
