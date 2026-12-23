<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Admin\Entities\AdminAuditEntry;
use App\Domain\Admin\Enums\AdminAuditAction;
use App\Domain\Admin\Repositories\AdminAuditLogRepository;
use App\Domain\JobApplications\Repositories\ModerationAppeals;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class EloquentModerationAppeals implements ModerationAppeals
{
    public function __construct(private readonly AdminAuditLogRepository $audit) {}

    private function decisions(): Builder
    {
        return DB::table('job_listing_review_actions as d')->join('job_listing_reports as r', 'r.id', '=', 'd.job_listing_report_id')
            ->join('job_listings as j', 'j.id', '=', 'r.job_listing_id')->whereIn('d.action', ['hide', 'request_changes']);
    }

    public function page(?int $owner, int $page): array
    {
        $query = $this->decisions()->leftJoin('moderation_appeals as a', 'a.decision_id', '=', 'd.id');
        if ($owner !== null) {
            $query->where('j.employer_id', $owner);
        } else {
            $query->whereNotNull('a.id')->whereNull('a.resolved_at');
        }
        $results = $query->orderByDesc('d.id')->paginate(20, ['d.id', 'r.id as reportId', 'j.title', 'd.action', 'd.employer_feedback as feedback', 'a.statement', 'a.outcome', 'a.resolution'], page: $page);

        return ['items' => $results->items(), 'lastPage' => $results->lastPage()];
    }

    public function submit(int $owner, int $decision, string $statement): bool
    {
        return DB::transaction(function () use ($owner, $decision, $statement) {
            if (! $this->decisions()->where('d.id', $decision)->where('j.employer_id', $owner)->lockForUpdate()->first(['d.id'])) {
                return false;
            }
            $existing = DB::table('moderation_appeals')->where('decision_id', $decision)->first();
            if ($existing) {
                return $existing->outcome === null && $existing->statement === $statement;
            }
            DB::table('moderation_appeals')->insert(['decision_id' => $decision, 'statement' => $statement, 'submitted_at' => now('UTC')]);

            return true;
        });
    }

    public function resolve(int $decision, int $actor, string $outcome, string $reason): bool
    {
        return DB::transaction(function () use ($decision, $actor, $outcome, $reason) {
            $appeal = DB::table('moderation_appeals')->where('decision_id', $decision)->lockForUpdate()->first();
            if (! $appeal) {
                return false;
            }
            if ($appeal->resolved_at) {
                return $appeal->outcome === $outcome && $appeal->resolution === $reason;
            }
            $now = now('UTC')->toDateTimeImmutable();
            DB::table('moderation_appeals')->where('id', $appeal->id)->update(['outcome' => $outcome, 'resolution' => $reason, 'reviewer_id' => $actor, 'resolved_at' => $now]);
            $reportId = DB::table('job_listing_review_actions')->where('id', $decision)->value('job_listing_report_id');
            if ($outcome === 'reopen') {
                DB::table('job_listing_reports')->where('id', $reportId)->update(['reviewed_at' => null]);
            }
            $user = DB::table('users')->find($actor);
            $this->audit->record(new AdminAuditEntry(null, $actor, null, $user->name, $user->email, "Decision #{$decision}, report #{$reportId}", '',
                AdminAuditAction::AppealResolved, null, $outcome.' · '.$reason, $now));

            return true;
        });
    }
}
