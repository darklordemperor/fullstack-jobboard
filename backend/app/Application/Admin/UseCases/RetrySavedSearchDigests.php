<?php

namespace App\Application\Admin\UseCases;

use App\Application\JobListings\UseCases\SendSavedJobSearchDigests;
use App\Domain\Admin\Repositories\OperationsRepository;
use DateTimeImmutable;
use Psr\Clock\ClockInterface;

final readonly class RetrySavedSearchDigests
{
    public function __construct(
        private OperationsRepository $operations,
        private SendSavedJobSearchDigests $digests,
        private ClockInterface $clock,
    ) {}

    public function execute(int $runId, callable $onFailure): void
    {
        $this->operations->withDigestRetryLock($runId, function (array $ids, DateTimeImmutable $cutoff) use ($runId, $onFailure): void {
            $result = $this->digests->execute($onFailure, $ids, $cutoff);
            $this->operations->finish(
                $runId,
                $this->clock->now(),
                $result['sent'],
                $result['failed'],
                $result['failedSearchIds'],
                count($ids) - $result['sent'] - $result['failed'],
            );
        });
    }
}
