<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\DeadlineNotification;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class DeadlineReminders
{
    public function __construct(private readonly RecruitingTeamRepository $teams) {}

    private static function bookmarks()
    {
        return DB::table('saved_job_listings as s')->join('job_listings as j', 'j.id', '=', 's.job_listing_id')
            ->whereIn('j.id', JobListing::query()->acceptingApplications()->select('id'))
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('job_applications as a')
                ->whereColumn('a.applicant_id', 's.user_id')->whereColumn('a.job_listing_id', 'j.id'));
    }

    public function current(string $event, int $user): bool
    {
        [$kind,$id,$value] = explode(':', $event);
        if ($kind === 'saved') {
            return self::bookmarks()->where('s.user_id', $user)->where('j.id', $id)->where('j.application_deadline', $value)->exists();
        }
        return false;
    }

    public function send(CarbonImmutable $now): int
    {
        $sent = 0;
        $local = $now->setTimezone('Asia/Bangkok');
        $saved = self::bookmarks()->where('j.application_deadline', '<=', $local->addDays(3)->toDateString())
            ->select('s.user_id', 'j.id', 'j.title', 'j.application_deadline')->orderBy('j.id')->orderBy('s.user_id');
        foreach ($saved->lazy(100) as $row) {
            $end = CarbonImmutable::parse($row->application_deadline, 'Asia/Bangkok')->addDay();
            if ($end > $local->addHours(72)) {
                continue;
            }
            $hours = $end <= $local->addDay() ? 24 : 72;
            $sent += $this->deliver($row->user_id, new DeadlineNotification("saved:{$row->id}:{$row->application_deadline}:{$hours}",
                $hours === 24 ? 'Applications close within 24 hours' : 'Applications close within 72 hours',
                $row->title.' · '.$row->application_deadline, "/jobseeker/browse/{$row->id}"));
        }

        return $sent;
    }

    private function deliver(int $id, DeadlineNotification $notice): int
    {
        return DB::transaction(function () use ($id, $notice) {
            $key = ['user_id' => $id, 'event' => $notice->event];
            if (DB::table('deadline_deliveries')->where($key)->exists()) {
                return 0;
            }
            $user = User::find($id);
            if (! $user || $user->isSuspended() || ! $notice->via($user) || ! $this->current($notice->event, $id)) {
                return 0;
            }
            if (! DB::table('deadline_deliveries')->insertOrIgnore($key + ['created_at' => now()])) {
                return 0;
            }
            $user->notify($notice);

            return 1;
        });
    }
}
