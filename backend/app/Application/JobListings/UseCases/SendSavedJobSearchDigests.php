<?php

namespace App\Application\JobListings\UseCases;

use App\Application\JobListings\Contracts\SavedJobSearchDigestNotifier;
use App\Domain\JobListings\Entities\SavedJobSearch;
use App\Domain\JobListings\Repositories\SavedJobSearchRepository;
use DateTimeImmutable;
use DateTimeZone;
use Psr\Clock\ClockInterface;
use Throwable;

final readonly class SendSavedJobSearchDigests
{
    public const TIME_ZONE = 'Asia/Bangkok';

    public function __construct(
        private SavedJobSearchRepository $searches,
        private SavedJobSearchDigestNotifier $notifier,
        private ClockInterface $clock,
    ) {}

    /**
     * @param  list<int>|null  $searchIds
     * @return array{sent: int, failed: int, failedSearchIds: list<int>}
     */
    public function execute(callable $onFailure, ?array $searchIds = null, ?DateTimeImmutable $cutoff = null, bool $scheduled = false): array
    {
        $at = $this->clock->now();
        $day = $at->setTimezone(new DateTimeZone(self::TIME_ZONE))->format('Y-m-d');
        $cutoff ??= $at;
        $sent = 0;
        $failedSearchIds = [];

        foreach ($searchIds ?? $this->searches->enabledIds($day) as $id) {
            try {
                $delivered = $this->searches->withDigestLock($id, function (SavedJobSearch $search) use ($cutoff, $at, $scheduled): bool {
                    $day = $search->dueDay($at, $scheduled);
                    if ($day === null) {
                        return false;
                    }
                    $matches = $this->searches->claimMatches($search, $cutoff);
                    if ($matches['count'] === 0) {
                        return false;
                    }

                    $this->notifier->notify($search, $matches['id'], $matches['count'], $matches['titles']);
                    $this->searches->markDigestSent($search, $day, $matches['count'], $at);

                    return true;
                });
                $sent += (int) $delivered;
            } catch (Throwable $error) {
                $failedSearchIds[] = $id;
                $onFailure($error);
            }
        }

        return ['sent' => $sent, 'failed' => count($failedSearchIds), 'failedSearchIds' => $failedSearchIds];
    }
}
