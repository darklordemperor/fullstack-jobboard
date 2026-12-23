<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Models\User;
use App\Notifications\RecruitingSlaReminder;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use stdClass;

final class RecruitingSlaReminders
{
    public const array STAGES = ['submitted', 'reviewing', 'shortlisted'];

    public function __construct(private readonly RecruitingTeamRepository $teams, private readonly RecruiterAvailability $availability) {}

    public function send(CarbonImmutable $now): int
    {
        $sent = 0;
        foreach (DB::table('recruiting_stage_limits')->lazyById(100, 'employer_id') as $workspace) {
            $limits = json_decode($workspace->days, true, flags: JSON_THROW_ON_ERROR);
            $applications = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
                ->where('j.employer_id', $workspace->employer_id)->whereNotNull('a.assigned_recruiter_id')
                ->where(function (Builder $query) use ($limits, $now): void {
                    foreach (self::STAGES as $stage) {
                        $cutoff = $now->addDay()->subDays($limits[$stage]);
                        $query->orWhere(fn (Builder $match) => $match->where('a.status', $stage)
                            ->whereRaw('COALESCE(a.status_changed_at, a.created_at) <= ?', [$cutoff]));
                    }
                })->select('a.id');
            foreach ($applications->lazyById(100, 'a.id', 'id') as $application) {
                $sent += (int) $this->sendOne((int) $application->id, $workspace, $limits, $now);
            }
        }

        return $sent;
    }

    private function sendOne(int $id, stdClass $workspace, array $limits, CarbonImmutable $now): int
    {
        return DB::transaction(function () use ($id, $workspace, $limits, $now): int {
            $item = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
                ->where('j.employer_id', $workspace->employer_id)->where('a.id', $id)
                ->whereIn('a.status', self::STAGES)->whereNotNull('a.assigned_recruiter_id')
                ->select('a.*', 'j.title')->lockForUpdate()->first();
            if ($item === null) {
                return 0;
            }
            $entered = CarbonImmutable::parse($item->status_changed_at ?? $item->created_at, 'UTC');
            $due = $entered->addDays($limits[$item->status]);
            $recipient = User::query()->where('role', 'employer')->whereNull('suspended_at')->find($item->assigned_recruiter_id);
            if ($due->isAfter($now->addDay()) || $recipient === null) {
                return 0;
            }
            $owner = (int) $workspace->employer_id;
            if ($owner !== $recipient->id && ! $this->teams->permissions($owner, $recipient->id, lock: false)?->manageApplications) {
                return 0;
            }
            $overdue = $due->lessThanOrEqualTo($now);
            $sent = 0;
            $away = $this->onLeave($recipient->id, $now);
            if (! $away) {
                $sent += (int) $this->deliver($item, $entered, $recipient, $owner, $overdue);
            }
            if ($overdue && $owner !== $recipient->id && ($due->addDay() <= $now || $away)) {
                $manager = User::query()->where('role', 'employer')->whereNull('suspended_at')->find($owner);
                if ($manager && ! $this->onLeave($owner, $now)) {
                    $sent += (int) $this->deliver($item, $entered, $manager, $owner, true);
                }
            }

            return $sent;
        }, 3);
    }

    private function onLeave(int $id, CarbonImmutable $now): bool
    {
        $rules = $this->availability->rules($id);

        return $rules && in_array($now->setTimezone($rules['timezone'])->toDateString(), $rules['daysOff'], true);
    }

    private function deliver(object $item, CarbonImmutable $entered, User $recipient, int $owner, bool $overdue): bool
    {
        $created = DB::table('recruiting_sla_deliveries')->insertOrIgnore([
            'application_id' => $item->id, 'recruiter_id' => $recipient->id, 'stage' => $item->status,
            'entered_at' => $entered->format('Y-m-d H:i:s.u'), 'event' => $overdue ? 'overdue' : 'due-soon',
        ]);
        if (! $created) {
            return false;
        }
        $recipient->notifyNow(new RecruitingSlaReminder($item->id, $item->title, $overdue, $owner === $recipient->id ? null : $owner));

        return true;
    }
}
