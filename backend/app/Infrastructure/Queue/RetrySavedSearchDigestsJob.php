<?php

namespace App\Infrastructure\Queue;

use App\Application\Admin\UseCases\RetrySavedSearchDigests;
use App\Domain\Admin\Repositories\OperationsRepository;
use Illuminate\Contracts\Queue\ShouldQueue;
use Psr\Clock\ClockInterface;
use Throwable;

final readonly class RetrySavedSearchDigestsJob implements ShouldQueue
{
    public function __construct(public int $runId) {}

    public function handle(RetrySavedSearchDigests $retry): void
    {
        $retry->execute($this->runId, report(...));
    }

    public function failed(Throwable $exception): void
    {
        app(OperationsRepository::class)->failDigestRetry($this->runId, app(ClockInterface::class)->now());
    }
}
