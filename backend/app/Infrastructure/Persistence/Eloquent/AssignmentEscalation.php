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
            $this->rotate($id, $row->id, $rule->last_member, $now);
        }

        return $created;
    }

    private function rotate(int $owner, int $application, ?int $cursor, CarbonImmutable $now): void
    {
        $members = array_column($this->teams->applicationAssignees($owner), 'id');
        sort($members);
        $offset = $cursor === null ? false : array_search($cursor, $members, true);
        if ($offset !== false) {
            $members = array_merge(array_slice($members, $offset + 1), array_slice($members, 0, $offset + 1));
        }
        foreach ($members as $member) {
            if (! $this->availability->allows($owner, $now->toIso8601String(), 1, $this->availability->rules($member))) {
                continue;
            }
            $this->assignment->assign($application, $owner, $owner, $member);
            DB::table('assignment_rules')->where('employer_id', $owner)->update(['last_member' => $member]);
            $this->teams->record($owner, $owner, 'Automatic assignment', "applications.auto_assigned.{$member}", $application, $now);

            return;
        }
    }
}
