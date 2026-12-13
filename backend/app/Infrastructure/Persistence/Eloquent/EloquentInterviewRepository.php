<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\Interviews\Exceptions\InterviewConflict;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Domain\Interviews\Entities\Interview as InterviewEntity;
use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\Interviews\Enums\RescheduleProposalStatus;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\Interviews\ValueObjects\InterviewPage;
use App\Domain\Interviews\ValueObjects\InterviewSlot;
use App\Domain\Interviews\ValueObjects\InterviewStatusCounts;
use App\Domain\Interviews\ValueObjects\RescheduleProposal;
use App\Models\Interview as InterviewModel;
use Closure;
use DateTimeImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

final class EloquentInterviewRepository implements InterviewRepository
{
    public function __construct(
        private readonly JobApplicationTransaction $transaction,
        private readonly EloquentJobApplicationTimeline $timeline,
        private readonly RecruiterAvailability $availability,
    ) {}

    public function create(
        int $jobApplicationId,
        int $employerId,
        int $candidateId,
        DateTimeImmutable $scheduledAt,
        int $durationMinutes,
        string $timezone,
        string $location,
        ?string $notes,
    ): InterviewEntity {
        $this->lockParticipants($employerId, $candidateId);
        $this->availability->ensureForApplication($jobApplicationId, $employerId, $scheduledAt, $durationMinutes);
        $endsAt = $scheduledAt->modify("+{$durationMinutes} minutes");
        if ($this->hasActiveConflict($employerId, $candidateId, $scheduledAt, $endsAt)) {
            throw new InterviewConflict;
        }

        $model = InterviewModel::query()->create([
            'job_application_id' => $jobApplicationId,
            'employer_id' => $employerId,
            'candidate_id' => $candidateId,
            'scheduled_at' => $scheduledAt,
            'duration_minutes' => $durationMinutes,
            'timezone' => $timezone,
            'location' => $location,
            'notes' => $notes,
            'status' => InterviewStatus::Scheduled,
        ]);

        $interview = $this->toEntity($model->load($this->relations()));
        $this->timeline->record($jobApplicationId, 'interview_scheduled', $interview->createdAt, $interview->scheduledAt, $interview->id);

        return $interview;
    }

    private function hasActiveConflict(
        int $employerId,
        int $candidateId,
        DateTimeImmutable $startsAt,
        DateTimeImmutable $endsAt,
        ?int $ignoreInterviewId = null,
    ): bool {
        return InterviewModel::query()
            ->whereIn('status', [InterviewStatus::Scheduled->value, InterviewStatus::Confirmed->value])
            ->where(fn (Builder $query) => $query
                ->where('employer_id', $employerId)
                ->orWhere('candidate_id', $candidateId))
            ->where('scheduled_at', '<', $endsAt)
            ->where('scheduled_at', '>', $startsAt->modify('-8 hours'))
            ->when($ignoreInterviewId, fn (Builder $query, int $id) => $query->whereKeyNot($id))
            ->lockForUpdate()
            ->get(['id', 'scheduled_at', 'duration_minutes'])
            ->contains(fn (InterviewModel $model) => DateTimeImmutable::createFromInterface($model->scheduled_at)
                ->modify("+{$model->duration_minutes} minutes") > $startsAt);
    }

    public function searchByEmployer(
        int $employerId,
        ?InterviewStatus $status,
        int $page,
        int $perPage,
    ): InterviewPage {
        return $this->paginate(
            InterviewModel::query()->where('employer_id', $employerId),
            $status,
            $page,
            $perPage,
        );
    }

    public function searchByCandidate(
        int $candidateId,
        ?InterviewStatus $status,
        int $page,
        int $perPage,
    ): InterviewPage {
        return $this->paginate(
            InterviewModel::query()->where('candidate_id', $candidateId),
            $status,
            $page,
            $perPage,
        );
    }

    public function activeForApplication(int $applicationId): array
    {
        return InterviewModel::query()->with($this->relations())
            ->where('job_application_id', $applicationId)
            ->whereIn('status', [InterviewStatus::Scheduled->value, InterviewStatus::Confirmed->value])
            ->orderBy('scheduled_at')->orderBy('id')->get()
            ->map($this->toEntity(...))->all();
    }

    public function update(int $id, Closure $change): ?InterviewEntity
    {
        $owner = InterviewModel::query()->find($id, ['job_application_id', 'employer_id', 'candidate_id']);
        if ($owner === null) {
            return null;
        }

        return $this->transaction->run((int) $owner->job_application_id, function () use ($id, $owner, $change): ?InterviewEntity {
            $this->lockParticipants((int) $owner->employer_id, (int) $owner->candidate_id);
            $model = InterviewModel::query()->with($this->relations())->lockForUpdate()->find($id);
            if ($model === null) {
                return null;
            }

            $before = $this->toEntity($model);
            $interview = $change($before);

            if ($interview->status->isActive() && ($before->scheduledAt != $interview->scheduledAt || $before->durationMinutes !== $interview->durationMinutes)) {
                $this->availability->ensureForApplication(
                    $interview->jobApplicationId, $interview->employerId, $interview->scheduledAt, $interview->durationMinutes, $interview->id,
                );
            }
            if ($interview->status->isActive() && $this->hasActiveConflict(
                $interview->employerId,
                $interview->candidateId,
                $interview->scheduledAt,
                $interview->endsAt(),
                $interview->id,
            )) {
                throw new InterviewConflict;
            }

            if ($before->scheduledAt != $interview->scheduledAt) {
                $model->reminded_at = null;
            }

            $model->update([
                'scheduled_at' => $interview->scheduledAt,
                'duration_minutes' => $interview->durationMinutes,
                'timezone' => $interview->timezone,
                'location' => $interview->location,
                'notes' => $interview->notes,
                'status' => $interview->status,
                'confirmed_at' => $interview->confirmedAt,
                'cancelled_at' => $interview->cancelledAt,
                'completed_at' => $interview->completedAt,
                'declined_at' => $interview->declinedAt,
                'no_show_at' => $interview->noShowAt,
                'reschedule_proposal' => $this->proposalAttributes($interview->rescheduleProposal),
                'calendar_sequence' => $interview->calendarSequence,
                'previous_slot' => $interview->previousSlot === null ? null : [
                    'startsAt' => $interview->previousSlot->startsAt->format(DATE_ATOM),
                    'endsAt' => $interview->previousSlot->endsAt->format(DATE_ATOM),
                    'timezone' => $interview->previousSlot->timezone,
                ],
            ]);
            $this->timeline->recordInterviewChange($before, $interview);

            return $this->toEntity($model->refresh()->load($this->relations()));
        });
    }

    public function dueReminderIds(DateTimeImmutable $now, DateTimeImmutable $until, int $afterId): array
    {
        return InterviewModel::query()
            ->whereIn('status', [InterviewStatus::Scheduled->value, InterviewStatus::Confirmed->value])
            ->whereNull('reminded_at')
            ->where('scheduled_at', '>', $now)
            ->where('scheduled_at', '<=', $until)
            ->where('id', '>', $afterId)
            ->orderBy('id')->limit(100)->pluck('id')
            ->map(fn ($id): int => (int) $id)->all();
    }

    public function sendReminderOnce(int $id, Closure $send): bool
    {
        return DB::transaction(function () use ($id, $send): bool {
            $model = InterviewModel::query()->whereNull('reminded_at')->lockForUpdate()->find($id);
            if ($model === null) {
                return false;
            }

            $sentAt = $send($this->toEntity($model->load($this->relations())));
            if ($sentAt === null) {
                return false;
            }

            DB::table($model->getTable())->where('id', $id)->update(['reminded_at' => $sentAt]);

            return true;
        }, attempts: 3);
    }

    public function cancelActiveForApplication(int $applicationId, DateTimeImmutable $cancelledAt): array
    {
        $models = InterviewModel::query()
            ->with($this->relations())
            ->where('job_application_id', $applicationId)
            ->whereIn('status', [InterviewStatus::Scheduled->value, InterviewStatus::Confirmed->value])
            ->lockForUpdate()
            ->get();

        if ($models->isEmpty()) {
            return [];
        }

        InterviewModel::query()->whereKey($models->modelKeys())->update([
            'status' => InterviewStatus::Cancelled,
            'cancelled_at' => $cancelledAt,
            'reschedule_proposal' => null,
            'calendar_sequence' => DB::raw('calendar_sequence + 1'),
            'updated_at' => $cancelledAt,
        ]);

        foreach ($models as $model) {
            $this->timeline->record($applicationId, 'interview_cancelled', $cancelledAt, interviewId: $model->id);
        }

        return $models->map(fn (InterviewModel $model): InterviewEntity => $this->toEntity($model)->cancel($cancelledAt))->all();
    }

    private function lockParticipants(int $employerId, int $candidateId): void
    {
        DB::table('users')
            ->whereIn('id', [$employerId, $candidateId])
            ->orderBy('id')
            ->lockForUpdate()
            ->get(['id']);
    }

    /** @param Builder<InterviewModel> $query */
    private function paginate(
        Builder $query,
        ?InterviewStatus $status,
        int $page,
        int $perPage,
    ): InterviewPage {
        $counts = $this->statusCounts(clone $query);

        $paginator = $query
            ->with($this->relations())
            ->when($status, fn (Builder $builder, InterviewStatus $value) => $builder->where('status', $value->value))
            ->orderBy('scheduled_at')
            ->orderBy('id')
            ->paginate(
                perPage: $perPage,
                columns: ['*'],
                pageName: 'page',
                page: $page,
            );

        return new InterviewPage(
            items: array_values(array_map($this->toEntity(...), $paginator->items())),
            currentPage: $paginator->currentPage(),
            perPage: $paginator->perPage(),
            lastPage: $paginator->lastPage(),
            total: $paginator->total(),
            counts: $counts,
        );
    }

    /** @param Builder<InterviewModel> $query */
    private function statusCounts(Builder $query): InterviewStatusCounts
    {
        $counts = $query
            ->selectRaw('COUNT(*) as total')
            ->selectRaw("SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) as scheduled")
            ->selectRaw("SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed")
            ->selectRaw("SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled")
            ->selectRaw("SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed")
            ->selectRaw("SUM(CASE WHEN status = 'declined' THEN 1 ELSE 0 END) as declined")
            ->selectRaw("SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END) as no_show")
            ->first();

        return new InterviewStatusCounts(
            total: (int) ($counts?->total ?? 0),
            scheduled: (int) ($counts?->scheduled ?? 0),
            confirmed: (int) ($counts?->confirmed ?? 0),
            cancelled: (int) ($counts?->cancelled ?? 0),
            completed: (int) ($counts?->completed ?? 0),
            declined: (int) ($counts?->declined ?? 0),
            noShow: (int) ($counts?->no_show ?? 0),
        );
    }

    /** @return array<int, string> */
    private function relations(): array
    {
        return [
            'jobApplication:id,job_listing_id,applicant_id',
            'jobApplication.jobListing:id,title',
            'employer:id,name',
            'candidate:id,name,email',
        ];
    }

    public function find(int $id, bool $lock = false): ?InterviewEntity
    {
        $query = InterviewModel::query();
        $model = ($lock ? $query->lockForUpdate() : $query)->find($id);

        return $model === null ? null : $this->toEntity($model);
    }

    private function toEntity(InterviewModel $model): InterviewEntity
    {
        $previousSlot = $model->previous_slot;

        return new InterviewEntity(
            id: (int) $model->getKey(),
            jobApplicationId: (int) $model->job_application_id,
            jobListingId: (int) $model->jobApplication->job_listing_id,
            jobTitle: $model->jobApplication->jobListing->title,
            employerId: (int) $model->employer_id,
            employerName: $model->employer->name,
            candidateId: (int) $model->candidate_id,
            candidateName: $model->candidate->name,
            candidateEmail: $model->candidate->email,
            scheduledAt: DateTimeImmutable::createFromInterface($model->scheduled_at),
            durationMinutes: (int) $model->duration_minutes,
            timezone: $model->timezone,
            location: $model->location,
            notes: $model->notes,
            status: $model->status,
            confirmedAt: $model->confirmed_at === null ? null : DateTimeImmutable::createFromInterface($model->confirmed_at),
            cancelledAt: $model->cancelled_at === null ? null : DateTimeImmutable::createFromInterface($model->cancelled_at),
            completedAt: $model->completed_at === null ? null : DateTimeImmutable::createFromInterface($model->completed_at),
            createdAt: DateTimeImmutable::createFromInterface($model->created_at),
            updatedAt: DateTimeImmutable::createFromInterface($model->updated_at),
            declinedAt: $model->declined_at,
            noShowAt: $model->no_show_at,
            rescheduleProposal: $this->toProposal($model->reschedule_proposal),
            calendarSequence: (int) $model->calendar_sequence,
            previousSlot: $previousSlot === null ? null : new InterviewSlot(
                new DateTimeImmutable($previousSlot['startsAt']),
                new DateTimeImmutable($previousSlot['endsAt']),
                $previousSlot['timezone'],
            ),
        );
    }

    /** @return array<string, string|null>|null */
    private function proposalAttributes(?RescheduleProposal $proposal): ?array
    {
        if ($proposal === null) {
            return null;
        }

        return [
            'id' => $proposal->id,
            'scheduledAt' => $proposal->scheduledAt->format(DATE_ATOM),
            'timezone' => $proposal->timezone,
            'reason' => $proposal->reason,
            'requestedAt' => $proposal->requestedAt->format(DATE_ATOM),
            'status' => $proposal->status->value,
            'resolvedAt' => $proposal->resolvedAt?->format(DATE_ATOM),
        ];
    }

    /** @param array{id: string, scheduledAt: string, timezone: string, reason: ?string, requestedAt: string, status: string, resolvedAt: ?string}|null $attributes */
    private function toProposal(?array $attributes): ?RescheduleProposal
    {
        return $attributes === null ? null : new RescheduleProposal(
            id: $attributes['id'],
            scheduledAt: new DateTimeImmutable($attributes['scheduledAt']),
            timezone: $attributes['timezone'],
            reason: $attributes['reason'],
            requestedAt: new DateTimeImmutable($attributes['requestedAt']),
            status: RescheduleProposalStatus::from($attributes['status']),
            resolvedAt: $attributes['resolvedAt'] === null ? null : new DateTimeImmutable($attributes['resolvedAt']),
        );
    }
}
