<?php

namespace App\Application\Admin\UseCases;

use App\Application\JobListings\Exceptions\JobListingReportNotFound;
use App\Domain\JobListings\Enums\JobListingReviewAction;
use App\Domain\JobListings\Repositories\JobListingModerationRepository;
use App\Domain\JobListings\Repositories\JobListingRepository;
use DomainException;
use Psr\Clock\ClockInterface;

final readonly class ManageJobListingReports
{
    public function __construct(
        private JobListingRepository $listings,
        private JobListingModerationRepository $moderation,
        private ClockInterface $clock,
    ) {}

    /** @return array{items: list<array<string, mixed>>, pagination: array<string, int>} */
    public function search(string $status, int $page, int $perPage): array
    {
        return $this->moderation->search($status, $page, $perPage);
    }

    /** @return array<string, mixed> */
    public function show(int $reportId, int $historyPage): array
    {
        $report = $this->moderation->findReport($reportId) ?? throw new JobListingReportNotFound;
        $revision = $this->moderation->latestRevision($reportId);

        return [
            'report' => $report,
            'canRestore' => $revision === null && $this->moderation->latestHideReportId($report['listingId']) === $reportId,
            'revision' => $revision,
            'history' => $this->moderation->history($report['listingId'], $historyPage),
        ];
    }

    public function review(int $reportId, int $adminId, JobListingReviewAction $action, string $reason, ?string $employerFeedback, ?int $revisionId): void
    {
        $initial = $this->moderation->findReport($reportId) ?? throw new JobListingReportNotFound;
        $listingId = $initial['listingId'];

        $this->listings->withLock($listingId, function () use ($listingId, $reportId, $adminId, $action, $reason, $employerFeedback, $revisionId): void {
            $report = $this->moderation->findReport($reportId) ?? throw new JobListingReportNotFound;

            if ($action === JobListingReviewAction::Restore || $action === JobListingReviewAction::RequestChanges) {
                if ($this->moderation->latestHideReportId($listingId) !== $reportId) {
                    throw new DomainException('This report does not control the current hidden listing.');
                }
                $revision = $this->moderation->latestRevision($reportId);
                if ($action === JobListingReviewAction::RequestChanges || $revision !== null || $revisionId !== null) {
                    if ($revision === null || $revision['id'] !== $revisionId || $revision['status'] !== 'pending') {
                        throw new DomainException('Select the current revision awaiting review.');
                    }
                }
            } else {
                if ($revisionId !== null) {
                    throw new DomainException('Choose a decision for the submitted revision.');
                }
                if ($report['reviewedAt'] !== null) {
                    throw new DomainException('This report has already been reviewed.');
                }
                if ($action === JobListingReviewAction::Hide && $report['moderationHidden']) {
                    throw new DomainException('This job listing is already hidden.');
                }
            }

            $this->moderation->recordDecision($listingId, $reportId, $adminId, $action, $reason, $this->clock->now(), $employerFeedback, $revisionId);
        });
    }
}
