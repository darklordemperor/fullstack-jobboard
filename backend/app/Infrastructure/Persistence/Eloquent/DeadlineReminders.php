<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\Entities\JobListing as JobListingEntity;
use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\DeadlineNotification;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class DeadlineReminders
{
    public function __construct(private readonly RecruitingTeamRepository $teams) {}

    public static function bookmarks()
    {
        return DB::table('saved_job_listings as s')->join('job_listings as j', 'j.id', '=', 's.job_listing_id')
            ->whereIn('j.id', JobListing::query()->acceptingApplications()->select('id'))
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('job_applications as a')
                ->whereColumn('a.applicant_id', 's.user_id')->whereColumn('a.job_listing_id', 'j.id'));
    }

    public static function offers()
    {
        return DB::table('job_offers as o')->join('job_applications as a', 'a.id', '=', 'o.job_application_id')
            ->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
            ->where('a.status', 'shortlisted')->whereIn('o.status', ['pending', 'expired'])
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('job_offers as newer')
                ->whereColumn('newer.job_application_id', 'a.id')->whereColumn('newer.id', '>', 'o.id'));
    }

    private static function dueInvitations(CarbonImmutable $now): Builder
    {
        $cutoff = $now->addHours(48);
        // A listing stays open through its last local calendar day.
        $lastDay = $cutoff->setTimezone(JobListingDeadline::TIME_ZONE)->subDay()->toDateString();

        return DB::table('talent_invitations as i')
            ->join('talent_memberships as m', 'm.id', '=', 'i.membership_id')
            ->joinSub(JobListing::query()->acceptingApplications()->select('id', 'title', 'application_deadline', 'employer_id'), 'j', 'j.id', '=', 'i.listing_id')
            ->whereColumn('j.employer_id', 'm.owner_id')
            ->where('i.status', 'pending')
            ->where('i.invited_at', '>', $now->subDays(14))
            ->where('m.expires_at', '>', $now)
            ->where(fn ($q) => $q->where('i.invited_at', '<=', $cutoff->subDays(14))
                ->orWhere('m.expires_at', '<=', $cutoff)
                ->orWhere('j.application_deadline', '<=', $lastDay))
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('job_applications as a')
                ->whereColumn('a.applicant_id', 'm.candidate_id')->whereColumn('a.job_listing_id', 'i.listing_id'));
    }

    private function sendInvitationReminders(CarbonImmutable $now): int
    {
        $sent = 0;
        $invitations = self::dueInvitations($now)
            ->select('m.candidate_id', 'i.membership_id', 'i.listing_id', 'j.title')
            ->orderBy('i.membership_id')->orderBy('i.listing_id');
        foreach ($invitations->lazy(100) as $invitation) {
            $event = "invitation:{$invitation->membership_id}:{$invitation->listing_id}";
            $sent += $this->deliver($invitation->candidate_id, new DeadlineNotification(
                $event, 'Job invitation expires within 48 hours', $invitation->title,
                '/jobseeker/applications?invite_status=pending#invitations',
            ));
        }

        return $sent;
    }

    private static function openWithoutClosingDate()
    {
        return JobListing::query()->acceptingApplications()->whereNull('application_deadline');
    }

    /** Asks once per period. The time is kept even without a delivery, because the listing page shows it too. */
    private function askWhetherStillOpen(CarbonImmutable $now): int
    {
        $before = $now->subDays(JobListingEntity::OPEN_CHECK_AFTER_DAYS);
        $sent = 0;
        $due = self::openWithoutClosingDate()->whereNull('open_check_sent_at')
            ->whereRaw('COALESCE(kept_open_at, published_at) <= ?', [$before->format('Y-m-d H:i:s')])
            ->select('id', 'employer_id', 'title');
        foreach ($due->lazyById(100) as $listing) {
            // The query builder leaves updated_at alone, because the employer changed nothing.
            if (DB::table('job_listings')->where('id', $listing->id)->whereNull('open_check_sent_at')
                ->update(['open_check_sent_at' => $now->format('Y-m-d H:i:s')]) === 1) {
                $sent += $this->deliver((int) $listing->employer_id, new DeadlineNotification(
                    "open:{$listing->id}:{$now->timestamp}", 'Is this job still accepting applications?', $listing->title, '/employer/jobs',
                ));
            }
        }

        return $sent;
    }

    public function current(string $event, int $user): bool
    {
        [$kind,$id,$value] = explode(':', $event);
        if ($kind === 'followup') {
            $task = DB::table('recruiter_follow_ups')->where('id', $id)->where('recruiter_id', $user)
                ->where('owner_id', $value)->whereNull('completed_at')->where('due_at', '<=', now('UTC'))->first();

            return $task && ((int) $value === $user || ($this->teams->permissions((int) $value, $user, false)?->allows('applications') ?? false));
        }
        if ($kind === 'open') {
            return self::openWithoutClosingDate()->where('employer_id', $user)->whereKey($id)
                ->first(['open_check_sent_at'])?->open_check_sent_at?->getTimestamp() === (int) $value;
        }
        if ($kind === 'invitation') {
            return self::dueInvitations(CarbonImmutable::now('UTC'))
                ->where('m.candidate_id', $user)->where('i.membership_id', $id)->where('i.listing_id', $value)->exists();
        }
        if ($kind === 'consent') {
            $expiry = DB::table('talent_memberships')->where('candidate_id', $user)->where('id', $id)->value('expires_at');
            if (! $expiry) {
                return false;
            }
            $end = CarbonImmutable::parse($expiry, 'UTC');

            return $end->isFuture() && $end <= now('UTC')->addDays(7) && (string) $end->timestamp === $value;
        }
        if ($kind === 'saved') {
            return self::bookmarks()->where('s.user_id', $user)->where('j.id', $id)->where('j.application_deadline', $value)->exists();
        }
        $query = self::offers()->where('o.id', $id);

        if ($kind !== 'expired') {
            $offer = $query->where('a.applicant_id', $user)->where('o.status', 'pending')->first(['o.expires_at', 'o.extension_status']);
            if (! $offer?->expires_at) {
                return false;
            }
            $deadline = CarbonImmutable::parse($offer->expires_at, 'UTC');
            $now = CarbonImmutable::now('UTC');

            return $deadline > $now && $deadline <= $now->addDay() && $event === self::offerEvent($id, $deadline, $now, $offer->extension_status);
        }
        $offer = $query->where('o.expires_at', '<=', now('UTC'))->first(['j.employer_id', 'a.assigned_recruiter_id']);
        if (! $offer) {
            return false;
        }

        return $user === (int) $offer->employer_id || ($user === (int) $offer->assigned_recruiter_id &&
            $this->teams->applicationAssignees($offer->employer_id, $user) !== []);
    }

    private static function offerEvent(int $id, CarbonImmutable $deadline, CarbonImmutable $now, ?string $status): string
    {
        $hours = $deadline <= $now->addHour() ? 1 : 24;

        // Keep existing delivery keys until the original deadline changes.
        return "offer:$id:$hours".($status === 'approved' ? ':'.$deadline->format('Uu') : '');
    }

    public function send(CarbonImmutable $now): int
    {
        $sent = $this->sendInvitationReminders($now) + $this->askWhetherStillOpen($now);
        $tasks = DB::table('recruiter_follow_ups')->whereNull('completed_at')->where('due_at', '<=', $now)->select('id', 'recruiter_id', 'owner_id', 'application_id');
        foreach ($tasks->lazyById(100) as $task) {
            $sent += $this->deliver($task->recruiter_id, new DeadlineNotification("followup:{$task->id}:{$task->owner_id}", 'Recruiter follow-up due', 'Open your private follow-ups in the recruiting workspace.', $task->owner_id === $task->recruiter_id ? "/employer/applications/{$task->application_id}#follow-ups" : "/employer/messages/{$task->owner_id}/{$task->application_id}?view=follow-ups"));
        }
        $members = DB::table('talent_memberships as m')->join('users as u', 'u.id', '=', 'm.owner_id')
            ->where('m.expires_at', '>', $now)->where('m.expires_at', '<=', $now->addDays(7))
            ->select('m.id', 'm.candidate_id', 'm.expires_at', 'u.name');
        foreach ($members->lazyById(100, 'm.id', 'id') as $m) {
            $end = CarbonImmutable::parse($m->expires_at, 'UTC')->timestamp;
            $sent += $this->deliver($m->candidate_id, new DeadlineNotification("consent:{$m->id}:$end", 'Talent consent expires within seven days', $m->name, "/jobseeker/applications#consent-{$m->id}"));
        }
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
        $offers = self::offers()->whereBetween('o.expires_at', [$now->subDay()->format('Y-m-d H:i:s.u'), $now->addDay()->format('Y-m-d H:i:s.u')])
            ->select('o.id', 'o.expires_at', 'o.extension_status', 'a.applicant_id', 'a.assigned_recruiter_id', 'a.id as application', 'j.employer_id', 'j.title');
        foreach ($offers->lazyById(100, 'o.id', 'id') as $offer) {
            $deadline = CarbonImmutable::parse($offer->expires_at, 'UTC');
            $expired = $deadline <= $now;
            $title = $deadline <= $now->addHour() ? 'Offer expires within an hour' : 'Offer expires within 24 hours';
            if ($expired && $offer->assigned_recruiter_id && $offer->assigned_recruiter_id !== $offer->employer_id) {
                $sent += $this->deliver($offer->assigned_recruiter_id, new DeadlineNotification("expired:{$offer->id}:24",
                    'Offer expired without a response', $offer->title,
                    "/employer/messages/{$offer->employer_id}/{$offer->application}?view=application"));
            }
            $sent += $this->deliver($expired ? $offer->employer_id : $offer->applicant_id,
                new DeadlineNotification($expired ? "expired:{$offer->id}:24" : self::offerEvent($offer->id, $deadline, $now, $offer->extension_status),
                    $expired ? 'Offer expired without a response' : $title,
                    $offer->title, ($expired ? '/employer' : '/jobseeker')."/applications/{$offer->application}"));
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
