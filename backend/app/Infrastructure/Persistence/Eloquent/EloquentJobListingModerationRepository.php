<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Admin\Entities\AdminAuditEntry;
use App\Domain\Admin\Enums\AdminAuditAction;
use App\Domain\Admin\Repositories\AdminAuditLogRepository;
use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Enums\JobListingReviewAction;
use App\Domain\JobListings\Repositories\JobListingModerationRepository;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use stdClass;

final class EloquentJobListingModerationRepository implements JobListingModerationRepository
{
    public function __construct(private readonly AdminAuditLogRepository $auditLog) {}

    public function hasReport(int $listingId, int $reporterId): bool
    {
        return DB::table('job_listing_reports')->where('job_listing_id', $listingId)
            ->where('reporter_id', $reporterId)->exists();
    }

    public function submit(JobListing $listing, int $reporterId, string $category, string $details, DateTimeImmutable $at): int
    {
        return (int) DB::table('job_listing_reports')->insertGetId([
            'job_listing_id' => $listing->id,
            'reporter_id' => $reporterId,
            'category' => $category,
            'details' => $details,
            'reported_title' => $listing->title,
            'reported_description' => $listing->description,
            'created_at' => $at,
        ]);
    }

    public function search(string $status, int $page, int $perPage): array
    {
        $query = $this->reports()
            ->when($status === 'pending', fn (Builder $query) => $query->whereNull('reports.reviewed_at'))
            ->when($status === 'reviewed', fn (Builder $query) => $query->whereNotNull('reports.reviewed_at'))
            ->when($status === 'revision_pending', fn (Builder $query) => $query
                ->whereNotNull('listings.moderation_hidden_at')
                ->whereExists(fn (Builder $revision) => $revision->from('job_listing_revisions')
                    ->whereColumn('job_listing_revisions.job_listing_report_id', 'reports.id')
                    ->whereNull('job_listing_revisions.review_action_id')))
            ->orderByDesc('reports.id');
        $paginator = $query->paginate($perPage, pageName: 'page', page: $page);

        return $this->toPage($paginator, $this->summary(...));
    }

    public function findReport(int $id): ?array
    {
        $report = $this->reports()->where('reports.id', $id)
            ->addSelect('reports.details', 'reports.reported_title', 'reports.reported_description', 'listings.description')
            ->first();

        return $report === null ? null : $this->summary($report) + [
            'details' => $report->details,
            'reportedTitle' => $report->reported_title,
            'reportedDescription' => $report->reported_description,
            'currentDescription' => $report->description,
        ];
    }

    public function history(int $listingId, int $page): array
    {
        $paginator = $this->actions($listingId)->orderByDesc('actions.id')
            ->paginate(10, ['actions.*'], 'historyPage', $page);

        return $this->toPage($paginator, fn (stdClass $row): array => [
            'id' => (int) $row->id,
            'reportId' => (int) $row->job_listing_report_id,
            'action' => $row->action,
            'reason' => $row->reason,
            'employerFeedback' => $row->employer_feedback,
            'adminName' => $row->admin_name,
            'createdAt' => $this->formatDate($row->created_at),
        ]);
    }

    public function latestHideReportId(int $listingId): ?int
    {
        $last = $this->latestVisibilityAction($listingId);

        return $last?->action === JobListingReviewAction::Hide->value ? (int) $last->job_listing_report_id : null;
    }

    public function latestRevision(int $reportId): ?array
    {
        $revision = DB::table('job_listing_revisions as revisions')
            ->leftJoin('job_listing_review_actions as decision', 'decision.id', '=', 'revisions.review_action_id')
            ->where('revisions.job_listing_report_id', $reportId)
            ->orderByDesc('revisions.id')->first(['revisions.id', 'revisions.snapshot', 'revisions.submitted_at',
                'decision.action', 'decision.employer_feedback', 'decision.created_at as reviewed_at']);

        if ($revision === null) {
            return null;
        }

        return [
            'id' => (int) $revision->id,
            'status' => match ($revision->action) {
                JobListingReviewAction::Restore->value => 'approved',
                JobListingReviewAction::RequestChanges->value => 'changes_requested',
                default => 'pending',
            },
            'feedback' => $revision->employer_feedback,
            'submittedAt' => $this->formatDate($revision->submitted_at),
            'reviewedAt' => $revision->reviewed_at === null ? null : $this->formatDate($revision->reviewed_at),
            'snapshot' => json_decode($revision->snapshot, true, flags: JSON_THROW_ON_ERROR),
        ];
    }

    public function employerStatus(int $listingId): ?array
    {
        $last = $this->latestVisibilityAction($listingId);
        if ($last === null) {
            return null;
        }

        $revision = $this->latestRevision((int) $last->job_listing_report_id);
        if ($revision === null && $last->action === JobListingReviewAction::Restore->value) {
            return null;
        }

        return [
            'status' => $revision['status'] ?? 'hidden',
            'feedback' => $revision === null ? $last->employer_feedback : $revision['feedback'],
            'submittedAt' => $revision['submittedAt'] ?? null,
            'reviewedAt' => $revision['reviewedAt'] ?? null,
        ];
    }

    public function submitRevision(int $reportId, JobListing $listing, DateTimeImmutable $at): void
    {
        DB::table('job_listing_revisions')->insert([
            'job_listing_report_id' => $reportId,
            'submitted_at' => $at,
            'snapshot' => json_encode([
                'title' => $listing->title,
                'description' => $listing->description,
                'location' => $listing->location,
                'employmentType' => $listing->employmentType->value, 'workMode' => $listing->workMode,
                'category' => $listing->category,
                'salaryMinimum' => $listing->salary->minimum,
                'salaryMaximum' => $listing->salary->maximum,
                'currency' => $listing->currency,
                'hiringTarget' => $listing->hiringTarget,
                'applicationDeadline' => $listing->applicationDeadline,
                'screeningQuestions' => $listing->screeningQuestions,
            ], JSON_THROW_ON_ERROR),
        ]);
    }

    public function recordDecision(int $listingId, int $reportId, int $adminId, JobListingReviewAction $action, string $reason, DateTimeImmutable $at, ?string $employerFeedback = null, ?int $revisionId = null): void
    {
        $actor = DB::table('users')->find($adminId, ['name', 'email']);
        if ($action === JobListingReviewAction::Hide || $action === JobListingReviewAction::Restore) {
            JobRecommendations::invalidate();
            DB::table('job_listings')->where('id', $listingId)->update([
                'moderation_hidden_at' => $action === JobListingReviewAction::Hide ? $at : null,
                'updated_at' => $at,
            ]);
        }

        if ($action === JobListingReviewAction::Hide || $action === JobListingReviewAction::Dismiss) {
            DB::table('job_listing_reports')->where('id', $reportId)->update(['reviewed_at' => $at]);
        }

        $decisionId = DB::table('job_listing_review_actions')->insertGetId([
            'job_listing_report_id' => $reportId,
            'admin_id' => $adminId,
            'admin_name' => $actor?->name,
            'action' => $action->value,
            'reason' => $reason,
            'employer_feedback' => $employerFeedback,
            'created_at' => $at,
        ]);

        if ($revisionId !== null) {
            DB::table('job_listing_revisions')->where('id', $revisionId)->update(['review_action_id' => $decisionId]);
        }

        $this->auditLog->record(new AdminAuditEntry(
            id: null,
            actorUserId: $adminId,
            targetUserId: null,
            actorName: $actor?->name ?? '',
            actorEmail: $actor?->email ?? '',
            targetName: "Listing report #{$reportId} (listing #{$listingId})",
            targetEmail: '',
            action: AdminAuditAction::ListingReviewed,
            previousValue: $revisionId === null ? null : "Revision #{$revisionId}",
            newValue: $action->value,
            createdAt: $at,
        ));
    }

    private function latestVisibilityAction(int $listingId): ?stdClass
    {
        return $this->actions($listingId)
            ->whereIn('actions.action', [JobListingReviewAction::Hide->value, JobListingReviewAction::Restore->value])
            ->orderByDesc('actions.id')->first(['actions.action', 'actions.job_listing_report_id', 'actions.employer_feedback']);
    }

    private function reports(): Builder
    {
        return DB::table('job_listing_reports as reports')
            ->join('job_listings as listings', 'listings.id', '=', 'reports.job_listing_id')
            ->join('users as employers', 'employers.id', '=', 'listings.employer_id')
            ->leftJoin('users as reporters', 'reporters.id', '=', 'reports.reporter_id')
            ->select('reports.id', 'reports.job_listing_id', 'reports.category', 'reports.created_at', 'reports.reviewed_at',
                'listings.title', 'listings.status', 'listings.moderation_hidden_at', 'employers.name as employer_name', 'reporters.name as reporter_name');
    }

    private function actions(int $listingId): Builder
    {
        return DB::table('job_listing_review_actions as actions')
            ->join('job_listing_reports as reports', 'reports.id', '=', 'actions.job_listing_report_id')
            ->where('reports.job_listing_id', $listingId);
    }

    /** @return array<string, mixed> */
    private function summary(stdClass $report): array
    {
        return [
            'id' => (int) $report->id,
            'listingId' => (int) $report->job_listing_id,
            'listingTitle' => $report->title,
            'listingStatus' => $report->status,
            'moderationHidden' => $report->moderation_hidden_at !== null,
            'employerName' => $report->employer_name,
            'reporterName' => $report->reporter_name,
            'category' => $report->category,
            'createdAt' => $this->formatDate($report->created_at),
            'reviewedAt' => $report->reviewed_at === null ? null : $this->formatDate($report->reviewed_at),
        ];
    }

    /** @return array{items: list<array<string, mixed>>, pagination: array<string, int>} */
    private function toPage(LengthAwarePaginator $page, callable $map): array
    {
        return [
            'items' => array_map($map, $page->items()),
            'pagination' => [
                'currentPage' => $page->currentPage(),
                'perPage' => $page->perPage(),
                'lastPage' => $page->lastPage(),
                'total' => $page->total(),
            ],
        ];
    }

    private function formatDate(string $value): string
    {
        return (new DateTimeImmutable($value, new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.u\Z');
    }
}
