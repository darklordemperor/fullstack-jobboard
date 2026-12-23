<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\JobApplications\UseCases\ManageApplicationAssignment;
use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Models\User;
use App\Notifications\RecruitingSlaReminder;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final readonly class AssignmentEscalation
{
    public function __construct(private RecruitingTeamRepository $teams, private RecruiterAvailability $availability, private ManageApplicationAssignment $assignment) {}

    public function run(CarbonImmutable $now): int
    {
        $count = 0;
        $due = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
            ->join('assignment_rules as r', 'r.employer_id', '=', 'j.employer_id')->where('r.enabled', true)
            ->whereNull('a.assigned_recruiter_id')->whereIn('a.status', RecruitingSlaReminders::STAGES)
            ->where('a.created_at', '<=', $now->subHour())->select('a.id', 'j.employer_id', 'j.title');
        foreach ($due->lazyById(100, 'a.id', 'id') as $item) {
            $count += DB::transaction(fn () => $this->process($item, $now), 3);
        }

        return $count;
    }

    private function process(object $item, CarbonImmutable $now): int
    {
        $id = (int) $item->employer_id;
        $rule = DB::table('assignment_rules')->where('employer_id', $id)->where('enabled', true)->lockForUpdate()->first();
        $owner = User::query()->where('role', 'employer')->whereNull('suspended_at')->find($id);
        if (! $owner || ! $rule) {
            return 0;
        }
        if ($rule->automatic) {
            DB::table('recruiting_team_members')->where('owner_id', $id)->lockForUpdate()->get(['id']);
        }
        $row = DB::table('job_applications')->whereNull('assigned_recruiter_id')->whereIn('status', RecruitingSlaReminders::STAGES)
            ->where('created_at', '<=', $now->subHours($rule->hours))->lockForUpdate()->find($item->id);
        if (! $row) {
            return 0;
        }
        $created = DB::table('deadline_deliveries')->insertOrIgnore(['user_id' => $id, 'event' => "unassigned:{$row->id}", 'created_at' => $now]);
        if ($created) {
            $owner->notifyNow(new RecruitingSlaReminder($row->id, $item->title, true, null, true));
        }
        if ($rule->automatic && CarbonImmutable::parse($row->created_at, 'UTC') <= $now->subHours($rule->hours * 2)) {
            $this->rotate($id, $row->id, $rule->last_member, $now, json_decode($rule->capacities ?? '{}', true));
        }

        return $created;
    }

    private function rotate(int $owner, int $application, ?int $cursor, CarbonImmutable $now, array $caps): void
    {
        $members = array_column($this->teams->applicationAssignees($owner), 'id');
        sort($members);
        $offset = $cursor === null ? false : array_search($cursor, $members, true);
        if ($offset !== false) {
            $members = array_merge(array_slice($members, $offset + 1), array_slice($members, 0, $offset + 1));
        }
        $loads = self::loads($owner);
        usort($members, fn ($a, $b) => ($loads[$a] ?? 0) <=> ($loads[$b] ?? 0));
        $available = $this->availability->allowsMembers($owner, $now->toIso8601String(), 1, $this->availability->rulesFor($members));
        $full = 0;
        foreach ($members as $member) {
            if (isset($caps[$member]) && ($loads[$member] ?? 0) >= $caps[$member]) {
                $full++;

                continue;
            }
            if (! $available[$member]) {
                continue;
            }
            $this->decision($application, $owner, 'Least active workload', $now, $member, $loads[$member] ?? 0);
            $this->assignment->assign($application, $owner, $owner, $member, 'automatic');
            DB::table('assignment_rules')->where('employer_id', $owner)->update(['last_member' => $member]);
            $this->teams->record($owner, $owner, 'Automatic assignment', "applications.auto_assigned.{$member}", $application, $now);

            return;
        }
        $this->decision($application, $owner, $full === count($members) ? 'At capacity' : 'No available recruiter', $now);
    }

    private function decision(int $id, int $owner, string $reason, CarbonImmutable $now, ?int $member = null, ?int $active = null): void
    {
        DB::table('assignment_decisions')->updateOrInsert(['application_id' => $id], ['employer_id' => $owner, 'code' => $member !== null ? 'least_loaded' : ($reason === 'At capacity' ? 'capacity' : 'unavailable'), 'recruiter_id' => $member, 'active_count' => $active, 'reason' => $reason, 'decided_at' => $now]);
    }

    public static function loads(int $owner): array
    {
        return DB::table('job_applications as a')->join('job_listings as j', 'a.job_listing_id', '=', 'j.id')->where('j.employer_id', $owner)->whereIn('a.status', RecruitingSlaReminders::STAGES)->whereNotNull('a.assigned_recruiter_id')->groupBy('a.assigned_recruiter_id')->selectRaw('a.assigned_recruiter_id,count(*) as total')->pluck('total', 'assigned_recruiter_id')->all();
    }
}
