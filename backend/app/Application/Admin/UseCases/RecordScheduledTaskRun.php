<?php

namespace App\Application\Admin\UseCases;

use App\Domain\Admin\Enums\MonitoredScheduledTask;
use App\Domain\Admin\Repositories\OperationsRepository;
use Closure;
use DateTimeImmutable;
use Psr\Clock\ClockInterface;
use Throwable;

final readonly class RecordScheduledTaskRun
{
    public function __construct(private OperationsRepository $operations, private ClockInterface $clock) {}

    /**
     * @param  Closure(DateTimeImmutable): array{processed: int, failed: int, failedSearchIds?: list<int>}  $action
     * @return array{processed: int, failed: int, failedSearchIds?: list<int>}
     */
    public function execute(MonitoredScheduledTask $task, Closure $action): array
    {
        $at = $this->clock->now();
        $id = $this->operations->start($task, $at);

        try {
            $result = $action($at);
        } catch (Throwable $exception) {
            $this->operations->finish($id, $this->clock->now(), null, null);

            throw $exception;
        }

        $this->operations->finish($id, $this->clock->now(), $result['processed'], $result['failed'], $result['failedSearchIds'] ?? null);

        return $result;
    }
}
