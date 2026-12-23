<?php

namespace App\Domain\Admin\Repositories;

use App\Domain\Admin\Enums\MonitoredScheduledTask;
use Closure;
use DateTimeImmutable;

interface OperationsRepository
{
    public function start(MonitoredScheduledTask $task, DateTimeImmutable $at): int;

    /** @param list<int>|null $failedSearchIds */
    public function finish(int $id, DateTimeImmutable $at, ?int $processed, ?int $failed, ?array $failedSearchIds = null, ?int $skipped = null): void;

    /** @return array{id: int, status: string} */
    public function requestDigestRetry(int $sourceId, int $actorId, string $actorName, DateTimeImmutable $at): array;

    /** @param  Closure(list<int>, DateTimeImmutable): void  $action */
    public function withDigestRetryLock(int $runId, Closure $action): void;

    public function failDigestRetry(int $runId, DateTimeImmutable $at): void;

    public function pruneBefore(DateTimeImmutable $cutoff): void;

    /** @return array<string, mixed> */
    public function snapshot(): array;
}
