<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Admin\Entities\AdminAuditEntry;
use App\Domain\Admin\Enums\AdminAuditAction;
use App\Domain\Admin\Enums\MonitoredScheduledTask;
use App\Domain\Admin\Repositories\AdminAuditLogRepository;
use App\Domain\Admin\Repositories\OperationsRepository;
use Carbon\CarbonImmutable;
use Closure;
use DateTimeImmutable;
use DomainException;
use Illuminate\Support\Facades\DB;
use stdClass;

final class EloquentOperationsRepository implements OperationsRepository
{
    public function __construct(private readonly AdminAuditLogRepository $auditLog) {}

    public function start(MonitoredScheduledTask $task, DateTimeImmutable $at): int
    {
        return (int) DB::table('scheduled_task_runs')->insertGetId([
            'command' => $task->value,
            'started_at' => $at,
            'status' => 'started',
        ]);
    }

    public function finish(int $id, DateTimeImmutable $at, ?int $processed, ?int $failed, ?array $failedSearchIds = null, ?int $skipped = null): void
    {
        DB::table('scheduled_task_runs')->where('id', $id)->update([
            'completed_at' => $at,
            'processed' => $processed,
            'failed' => $failed,
            'digest_search_ids' => $failedSearchIds === null ? null : json_encode($failedSearchIds, JSON_THROW_ON_ERROR),
            'skipped' => $skipped,
            'status' => $failed === 0 ? 'succeeded' : 'failed',
        ]);
    }

    public function requestDigestRetry(int $sourceId, int $actorId, string $actorName, DateTimeImmutable $at): array
    {
        return DB::transaction(function () use ($sourceId, $actorId, $actorName, $at): array {
            $runs = DB::table('scheduled_task_runs');
            $source = (clone $runs)->where('command', MonitoredScheduledTask::SavedSearchDigest->value)->lockForUpdate()->find($sourceId);
            if ($source === null || $source->status !== 'failed' || $this->digestSearchIds($source) === []) {
                throw new DomainException('This run has no recorded failed digest deliveries to retry.');
            }

            $existing = (clone $runs)->where('retry_of_id', $sourceId)->lockForUpdate()->first(['id', 'status']);
            if ($existing !== null) {
                return ['id' => (int) $existing->id, 'status' => $existing->status];
            }

            $id = $runs->insertGetId([
                'command' => MonitoredScheduledTask::SavedSearchDigest->value,
                'status' => 'started',
                'started_at' => $at,
                'retry_of_id' => $sourceId,
                'requested_by_id' => $actorId,
                'requested_by_name' => $actorName,
                'digest_cutoff_at' => $source->digest_cutoff_at ?? $source->started_at,
                'digest_search_ids' => $source->digest_search_ids,
            ]);

            $this->auditLog->record(new AdminAuditEntry(
                id: null,
                actorUserId: $actorId,
                targetUserId: null,
                actorName: $actorName,
                actorEmail: (string) DB::table('users')->where('id', $actorId)->value('email'),
                targetName: "Saved-search digest run #{$sourceId}",
                targetEmail: '',
                action: AdminAuditAction::DigestRetryRequested,
                previousValue: 'failed',
                newValue: "Retry #{$id}",
                createdAt: $at,
            ));

            return ['id' => (int) $id, 'status' => 'started'];
        }, attempts: 3);
    }

    public function withDigestRetryLock(int $runId, Closure $action): void
    {
        DB::transaction(function () use ($runId, $action): void {
            $run = $this->pendingDigestRetry($runId);
            if ($run !== null) {
                $action($this->digestSearchIds($run), CarbonImmutable::parse($run->digest_cutoff_at, 'UTC')->toDateTimeImmutable());
            }
        }, attempts: 3);
    }

    public function failDigestRetry(int $runId, DateTimeImmutable $at): void
    {
        DB::transaction(function () use ($runId, $at): void {
            $run = $this->pendingDigestRetry($runId);
            if ($run !== null) {
                $ids = $this->digestSearchIds($run);
                $this->finish($runId, $at, 0, count($ids), $ids, 0);
            }
        }, attempts: 3);
    }

    public function pruneBefore(DateTimeImmutable $cutoff): void
    {
        DB::table('scheduled_task_runs')->where('started_at', '<', $cutoff)->delete();
    }

    public function snapshot(): array
    {
        return [
            'tasks' => array_map(fn (MonitoredScheduledTask $task): array => [
                'command' => $task->value,
                'runs' => DB::table('scheduled_task_runs as runs')
                    ->leftJoin('scheduled_task_runs as retries', 'retries.retry_of_id', '=', 'runs.id')
                    ->where('runs.command', $task->value)
                    ->select('runs.*', 'retries.id as retry_run_id')
                    ->orderByDesc('runs.id')->limit(5)->get()->map(fn (stdClass $run): array => [
                        'id' => (int) $run->id,
                        'status' => $run->status,
                        'startedAt' => CarbonImmutable::parse($run->started_at, 'UTC')->toIso8601String(),
                        'completedAt' => $run->completed_at === null ? null : CarbonImmutable::parse($run->completed_at, 'UTC')->toIso8601String(),
                        'processed' => $run->processed === null ? null : (int) $run->processed,
                        'failed' => $run->failed === null ? null : (int) $run->failed,
                        'skipped' => $run->skipped === null ? null : (int) $run->skipped,
                        'retryOfId' => $run->retry_of_id === null ? null : (int) $run->retry_of_id,
                        'retryRunId' => $run->retry_run_id === null ? null : (int) $run->retry_run_id,
                        'requestedBy' => $run->requested_by_id === null ? null : ['id' => (int) $run->requested_by_id, 'name' => $run->requested_by_name],
                        'canRetry' => $task === MonitoredScheduledTask::SavedSearchDigest && $run->status === 'failed'
                            && $run->retry_run_id === null && $this->digestSearchIds($run) !== [],
                    ])->all(),
            ], MonitoredScheduledTask::cases()),
            'failedQueue' => $this->failedQueue(),
        ];
    }

    private function pendingDigestRetry(int $id): ?stdClass
    {
        return DB::table('scheduled_task_runs')->where('command', MonitoredScheduledTask::SavedSearchDigest->value)
            ->whereNotNull('retry_of_id')->where('status', 'started')->lockForUpdate()->find($id);
    }

    /** @return list<int> */
    private function digestSearchIds(stdClass $run): array
    {
        return $run->digest_search_ids === null ? [] : json_decode($run->digest_search_ids, true, flags: JSON_THROW_ON_ERROR);
    }

    private function failedQueue(): ?array
    {
        if (config('queue.failed.driver') !== 'database-uuids') {
            return null;
        }

        $query = DB::connection(config('queue.failed.database'))->table(config('queue.failed.table'));
        $total = $query->count();
        $items = $query->select('uuid', 'connection', 'queue', 'failed_at')->orderByDesc('id')->limit(25)
            ->get()->map(fn ($row): array => [
                'uuid' => $row->uuid,
                'connection' => $row->connection,
                'queue' => $row->queue,
                'failedAt' => CarbonImmutable::parse($row->failed_at, 'UTC')->toIso8601String(),
            ])->all();

        return ['total' => $total, 'items' => $items];
    }
}
