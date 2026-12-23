<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final readonly class WorkloadRebalance
{
    public function __construct(private RecruitingTeamRepository $teams, private RecruiterAvailability $availability, private JobApplicationRepository $applications) {}

    public function plan(int $owner, array $excluded, ?string $token, ?string $date = null, bool $scheduled = false): array
    {
        return DB::transaction(function () use ($owner, $excluded, $token, $date, $scheduled) {
            $now = CarbonImmutable::now('UTC');
            $rule = DB::table('assignment_rules')->where('employer_id', $owner)->lockForUpdate()->first();
            $caps = json_decode($rule->capacities ?? '{}', true, flags: JSON_THROW_ON_ERROR);
            DB::table('recruiting_team_members')->where('owner_id', $owner)->lockForUpdate()->get();
            $rows = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')->where('j.employer_id', $owner)->whereIn('a.status', RecruitingSlaReminders::STAGES)->whereNotNull('a.assigned_recruiter_id')->orderByDesc('a.id')->lock('for update of a')->get(['a.id', 'a.assigned_recruiter_id', 'a.status', 'a.updated_at', 'j.title']);
            $ids = DB::table('recruiting_team_members')->where('owner_id', $owner)->pluck('member_id')->push($owner);
            DB::table('users')->whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get(['id']);
            $names = array_column($this->teams->applicationAssignees($owner), 'name', 'id');
            ksort($names);
            if (! isset($names[$owner])) {
                throw new \DomainException('Workspace unavailable.');
            }
            $loads = array_replace(array_fill_keys(array_keys($names), 0), array_count_values($rows->pluck('assigned_recruiter_id')->all()));
            $rules = $this->availability->rulesFor(array_keys($names), lock: true);
            $available = $this->availability->allowsMembers($owner, $now->toIso8601String(), 1, $rules, lock: true);
            if ($date) {
                $forecast = (new RecruiterForecast)->days($owner, $this->teams->applicationAssignees($owner), 30);
                if (! in_array($date, array_column($forecast, 'date'), true)) {
                    throw new \DomainException('Forecast expired.');
                }
                foreach ($forecast as $day) {
                    if ($day['date'] !== $date) {
                        continue;
                    }
                    $id = $day['member'];
                    $available[$id] = $available[$id] && ! $day['off'];
                    $caps[$id] = $day['capacity'];
                }
            }
            $before = $loads;
            $blocked = [];
            $moves = [];
            foreach ($rows as $row) {
                $from = $row->assigned_recruiter_id;
                $away = ! ($available[$from] ?? false);
                if (in_array($row->id, $excluded) || (! $away && $loads[$from] <= ($caps[$from] ?? PHP_INT_MAX))) {
                    continue;
                }
                $target = null;
                foreach ($available as $id => $ok) {
                    if ($ok && $id !== $from && $loads[$id] < ($caps[$id] ?? PHP_INT_MAX) && ($target === null || $loads[$id] < $loads[$target])) {
                        $target = $id;
                    }
                }
                if ($target === null) {
                    $blocked[] = ['id' => $row->id, 'title' => $row->title, 'reason' => in_array(true, array_diff_key($available, [$from => true]), true) ? 'No remaining capacity' : 'No available colleague'];

                    continue;
                }
                $loads[$from]--;
                $loads[$target]++;
                $moves[] = ['id' => $row->id, 'title' => $row->title, 'sourceId' => $from, 'from' => $names[$from] ?? '#'.$from, 'to' => $names[$target], 'target' => $target, 'reason' => $away ? 'Unavailable recruiter' : 'Over capacity'];
            }
            $version = hash('sha256', json_encode([$owner, $date, $rows, $excluded, $names, $caps, $rules, $available, $moves], JSON_THROW_ON_ERROR));
            if ($token !== null) {
                if (! hash_equals($version, $token)) {
                    throw new \DomainException('Preview changed.');
                }
                // Members, applications and accounts are locked above, and every target is an active recruiter.
                if (! $this->applications->assignRecruiters(array_column($moves, 'target', 'id'), $owner, $owner, $scheduled ? 'scheduled' : 'rebalance')) {
                    throw new JobApplicationNotFound;
                }
                $this->teams->recordMany($owner, $owner, $names[$owner], array_map(fn (array $move): string => 'applications.rebalanced.'.$move['target'], array_column($moves, null, 'id')), $now);
            }

            $totals = [];
            foreach ($before as $id => $count) {
                $totals[] = ['id' => $id, 'name' => $names[$id] ?? '#'.$id, 'before' => $count, 'after' => $loads[$id]];
            }

            return ['blocked' => $blocked, 'totals' => $totals, 'moves' => $moves, 'token' => $version];
        }, 3);
    }
}
