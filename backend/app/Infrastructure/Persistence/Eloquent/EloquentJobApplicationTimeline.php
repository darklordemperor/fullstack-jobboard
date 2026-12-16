<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Interviews\Entities\Interview;
use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\JobApplications\Repositories\JobApplicationTimeline;
use App\Domain\JobApplications\ValueObjects\JobApplicationTimelineEvent;
use App\Domain\JobApplications\ValueObjects\JobApplicationTimelinePage;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Support\Facades\DB;

final class EloquentJobApplicationTimeline implements JobApplicationTimeline
{
    public function record(int $applicationId, string $type, DateTimeImmutable $at, ?DateTimeImmutable $relatedAt = null, ?int $interviewId = null): void
    {
        $utc = new DateTimeZone('UTC');
        $event = DB::table('job_application_timeline_events')->insertGetId([
            'job_application_id' => $applicationId,
            'type' => $type, 'interview_id' => $interviewId,
            'occurred_at' => $at->setTimezone($utc)->format('Y-m-d H:i:s.u'),
            'related_at' => $relatedAt?->setTimezone($utc)->format('Y-m-d H:i:s.u'),
        ]);
        if (in_array($type, ['application_submitted', 'application_reviewing', 'application_shortlisted'], true)) {
            DB::table('application_stage_owners')->insert(['event_id' => $event, 'recruiter_id' => DB::table('job_applications')->where('id', $applicationId)->value('assigned_recruiter_id')]);
        }
    }

    public function recordInterviewChange(Interview $before, Interview $after): void
    {
        if ($after->status !== $before->status) {
            $rescheduled = $after->status === InterviewStatus::Scheduled;
            $this->record($after->jobApplicationId, $rescheduled ? 'interview_rescheduled' : 'interview_'.$after->status->value, $after->updatedAt, $rescheduled ? $after->scheduledAt : null, interviewId: $after->id);
        } elseif ($after->status === InterviewStatus::Scheduled && (
            $before->scheduledAt != $after->scheduledAt || $before->durationMinutes !== $after->durationMinutes ||
            $before->location !== $after->location || $before->timezone !== $after->timezone || $before->notes !== $after->notes
        )) {
            $this->record($after->jobApplicationId, 'interview_rescheduled', $after->updatedAt, $after->scheduledAt, interviewId: $after->id);
        }

        $proposal = $after->rescheduleProposal;
        if ($proposal !== null && $proposal->id !== $before->rescheduleProposal?->id) {
            $this->record($after->jobApplicationId, 'interview_reschedule_requested', $proposal->requestedAt, $proposal->scheduledAt, interviewId: $after->id);
        } elseif ($proposal?->resolvedAt !== null && $proposal->status !== $before->rescheduleProposal?->status) {
            $this->record($after->jobApplicationId, 'interview_reschedule_'.$proposal->status->value, $proposal->resolvedAt, interviewId: $after->id);
        }
    }

    public function page(int $applicationId, int $page, int $perPage, DateTimeImmutable $now, bool $candidate = false, ?string $group = null): JobApplicationTimelinePage
    {
        $utc = new DateTimeZone('UTC');
        $offers = DB::table('job_offers')->where('job_application_id', $applicationId);
        $events = DB::table('job_application_timeline_events')->where('job_application_id', $applicationId)
            ->selectRaw("id, 'activity' as source, type, occurred_at, related_at")
            ->unionAll((clone $offers)->selectRaw("id, 'sent' as source, 'offer_sent' as type, sent_at as occurred_at, expires_at as related_at"))
            ->unionAll((clone $offers)->whereIn('status', ['accepted', 'declined', 'cancelled', 'revoked'])->whereNotNull('resolved_at')
                ->selectRaw("id, 'outcome' as source, CASE status WHEN 'accepted' THEN 'offer_accepted' WHEN 'declined' THEN 'offer_declined' WHEN 'revoked' THEN 'offer_revoked' ELSE 'offer_cancelled' END as type, resolved_at as occurred_at, NULL as related_at"))
            ->unionAll((clone $offers)->whereIn('status', ['pending', 'expired'])->where('expires_at', '<=', $now->setTimezone($utc)->format('Y-m-d H:i:s.u'))
                ->selectRaw("id, 'outcome' as source, 'offer_expired' as type, expires_at as occurred_at, NULL as related_at"));

        if ($candidate) {
            $events->unionAll(DB::table('application_messages')->where('job_application_id', $applicationId)->selectRaw("id,'message' as source,'message_posted' as type,created_at as occurred_at,NULL as related_at"))
                ->unionAll(DB::table('onboarding_tasks')->where('job_application_id', $applicationId)->where('responsible', 'jobseeker')->whereNotNull('completed_at')->selectRaw("id,'onboarding' as source,'onboarding_completed' as type,completed_at as occurred_at,NULL as related_at"));
        }
        $paginator = DB::query()->fromSub($events, 'timeline')->when($group, fn ($q) => $q->where('type', 'like', $group.'_%'))
            ->orderByDesc('occurred_at')->orderByDesc('source')->orderByDesc('id')
            ->paginate(perPage: $perPage, page: $page);

        return new JobApplicationTimelinePage(
            items: array_map(fn ($event): JobApplicationTimelineEvent => new JobApplicationTimelineEvent(
                key: $event->source.'-'.$event->id,
                type: $event->type,
                occurredAt: new DateTimeImmutable($event->occurred_at, $utc),
                relatedAt: $event->related_at === null ? null : new DateTimeImmutable($event->related_at, $utc),
            ), $paginator->items()),
            currentPage: $paginator->currentPage(),
            perPage: $paginator->perPage(),
            lastPage: $paginator->lastPage(),
            total: $paginator->total(),
        );
    }
}
