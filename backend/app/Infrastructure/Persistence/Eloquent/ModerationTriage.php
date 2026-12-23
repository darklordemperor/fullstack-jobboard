<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class ModerationTriage
{
    public function page(int $reviewer, array $filters): array
    {
        $cases = $this->cases('report')->unionAll($this->cases('appeal'));
        $query = DB::query()->fromSub($cases, 'cases')->leftJoin('moderation_triage as triage', function ($join): void {
            $join->on('triage.kind', 'cases.kind')->on('triage.case_id', 'cases.id');
        })->select('cases.*', 'triage.reviewer_id as reviewerId', 'triage.due_on as dueOn')->selectRaw("COALESCE(triage.priority, 'normal') as priority");
        if (isset($filters['kind'])) {
            $query->where('cases.kind', $filters['kind']);
        }
        if (isset($filters['priority'])) {
            $query->whereRaw("COALESCE(triage.priority, 'normal') = ?", [$filters['priority']]);
        }
        match ($filters['assignment'] ?? null) {
            'mine' => $query->where('triage.reviewer_id', $reviewer),
            'unassigned' => $query->whereNull('triage.reviewer_id'),
            default => null,
        };
        if ($filters['overdue'] ?? false) {
            $query->where('triage.due_on', '<', now('Asia/Bangkok')->toDateString());
        }
        $page = $query->orderByRaw("CASE triage.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'low' THEN 4 ELSE 3 END")
            ->orderByRaw('CASE WHEN triage.due_on IS NULL THEN 1 ELSE 0 END')->orderBy('triage.due_on')
            ->orderBy('cases.kind')->orderByDesc('cases.id')->paginate(20, page: (int) ($filters['page'] ?? 1));

        return [
            'items' => $page->items(), 'lastPage' => $page->lastPage(),
            'reviewers' => DB::table('users')->where('role', 'admin')->orderBy('name')->get(['id', 'name']),
        ];
    }

    /**
     * Returns false when the case is not open.
     *
     * @param  array{reviewer_id: ?int, priority: string, due_on: ?string}  $next
     */
    public function assign(string $kind, int $case, int $actor, string $actorName, array $next): bool
    {
        return DB::transaction(function () use ($kind, $case, $actor, $actorName, $next): bool {
            if (! $this->cases($kind)->where($kind === 'report' ? 'r.id' : 'a.decision_id', $case)->lockForUpdate()->first()) {
                return false;
            }
            $key = ['kind' => $kind, 'case_id' => $case];
            $current = DB::table('moderation_triage')->where($key)->first();
            $previous = [
                'reviewer_id' => isset($current->reviewer_id) ? (int) $current->reviewer_id : null,
                'priority' => $current->priority ?? 'normal',
                'due_on' => $current->due_on ?? null,
            ];
            if ($previous === $next) {
                return true;
            }
            $names = DB::table('users')->whereIn('id', array_filter([$previous['reviewer_id'], $next['reviewer_id']]))->pluck('name', 'id');
            $snapshot = fn (array $values): string => json_encode(
                $values + ['reviewer_name' => $names->get($values['reviewer_id'] ?? 0)],
                JSON_THROW_ON_ERROR,
            );
            DB::table('moderation_triage')->upsert([$key + $next], ['kind', 'case_id'], array_keys($next));
            DB::table('moderation_triage_history')->insert($key + [
                'actor_id' => $actor, 'actor_name' => $actorName,
                'previous_values' => $snapshot($previous), 'new_values' => $snapshot($next), 'changed_at' => now('UTC'),
            ]);

            return true;
        });
    }

    public function exists(string $kind, int $case): bool
    {
        return DB::table($kind === 'report' ? 'job_listing_reports' : 'moderation_appeals')
            ->where($kind === 'report' ? 'id' : 'decision_id', $case)->exists();
    }

    public function history(string $kind, int $case, int $page): array
    {
        $rows = DB::table('moderation_triage_history')->where(['kind' => $kind, 'case_id' => $case])
            ->orderByDesc('id')->paginate(10, page: $page);

        return [
            'items' => $rows->getCollection()->map(fn ($row) => [
                'id' => (int) $row->id, 'actorName' => $row->actor_name,
                'changedAt' => CarbonImmutable::parse($row->changed_at, 'UTC')->toIso8601String(),
                'previous' => json_decode($row->previous_values, true, flags: JSON_THROW_ON_ERROR),
                'next' => json_decode($row->new_values, true, flags: JSON_THROW_ON_ERROR),
            ])->all(),
            'lastPage' => $rows->lastPage(),
        ];
    }

    private function cases(string $kind): Builder
    {
        $reports = DB::table('job_listing_reports as r')->join('job_listings as j', 'j.id', '=', 'r.job_listing_id');
        if ($kind === 'report') {
            return $reports->whereNull('r.reviewed_at')
                ->selectRaw("'report' as kind, r.id, r.id as reportId, j.title");
        }

        return $reports->join('job_listing_review_actions as d', 'd.job_listing_report_id', '=', 'r.id')
            ->join('moderation_appeals as a', 'a.decision_id', '=', 'd.id')->whereNull('a.resolved_at')
            ->selectRaw("'appeal' as kind, a.decision_id as id, r.id as reportId, j.title");
    }
}
