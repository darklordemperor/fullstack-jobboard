<?php

namespace App\Http\Controllers\Api;

use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

final class ModerationTriageController
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $filters = $request->validate([
            'kind' => ['sometimes', 'in:report,appeal'],
            'priority' => ['sometimes', 'in:low,normal,high,urgent'],
            'assignment' => ['sometimes', 'in:mine,unassigned'],
            'overdue' => ['sometimes', 'boolean'],
            'page' => ['sometimes', 'integer', 'min:1'],
        ]);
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
            'mine' => $query->where('triage.reviewer_id', $request->user()->id),
            'unassigned' => $query->whereNull('triage.reviewer_id'),
            default => null,
        };
        if ($request->boolean('overdue')) {
            $query->where('triage.due_on', '<', now('Asia/Bangkok')->toDateString());
        }
        $page = $query->orderByRaw("CASE triage.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'low' THEN 4 ELSE 3 END")
            ->orderByRaw('CASE WHEN triage.due_on IS NULL THEN 1 ELSE 0 END')->orderBy('triage.due_on')
            ->orderBy('cases.kind')->orderByDesc('cases.id')->paginate(20);

        return ApiResponse::success([
            'items' => $page->items(), 'lastPage' => $page->lastPage(),
            'reviewers' => DB::table('users')->where('role', 'admin')->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function update(Request $request, string $kind, int $case): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $data = $request->validate([
            'reviewerId' => ['present', 'nullable', 'integer', Rule::exists('users', 'id')->where('role', 'admin')],
            'priority' => ['required', 'in:low,normal,high,urgent'],
            'dueOn' => ['present', 'nullable', 'date_format:Y-m-d'],
        ]);
        $actor = $request->user();
        DB::transaction(function () use ($kind, $case, $data, $actor): void {
            $id = $kind === 'report' ? 'r.id' : 'a.decision_id';
            abort_unless($this->cases($kind)->where($id, $case)->lockForUpdate()->first(), 404);
            $key = ['kind' => $kind, 'case_id' => $case];
            $current = DB::table('moderation_triage')->where($key)->first();
            $next = [
                'reviewer_id' => $data['reviewerId'] === null ? null : (int) $data['reviewerId'],
                'priority' => $data['priority'], 'due_on' => $data['dueOn'],
            ];
            $previous = [
                'reviewer_id' => isset($current->reviewer_id) ? (int) $current->reviewer_id : null,
                'priority' => $current->priority ?? 'normal',
                'due_on' => $current->due_on ?? null,
            ];
            if ($previous === $next) {
                return;
            }
            $names = DB::table('users')->whereIn('id', array_filter([$previous['reviewer_id'], $next['reviewer_id']]))->pluck('name', 'id');
            $snapshot = fn (array $values): string => json_encode(
                $values + ['reviewer_name' => $names->get($values['reviewer_id'] ?? 0)],
                JSON_THROW_ON_ERROR,
            );
            DB::table('moderation_triage')->upsert([$key + $next], ['kind', 'case_id'], array_keys($next));
            DB::table('moderation_triage_history')->insert($key + [
                'actor_id' => $actor->id, 'actor_name' => $actor->name,
                'previous_values' => $snapshot($previous), 'new_values' => $snapshot($next), 'changed_at' => now('UTC'),
            ]);
        });

        return ApiResponse::success(message: 'Moderation assignment saved.');
    }

    public function history(Request $request, string $kind, int $case): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        abort_unless(DB::table($kind === 'report' ? 'job_listing_reports' : 'moderation_appeals')
            ->where($kind === 'report' ? 'id' : 'decision_id', $case)->exists(), 404);
        $input = $request->validate(['page' => ['sometimes', 'integer', 'min:1']]);
        $page = DB::table('moderation_triage_history')->where(['kind' => $kind, 'case_id' => $case])
            ->orderByDesc('id')->paginate(10, page: $input['page'] ?? 1);

        return ApiResponse::success([
            'items' => $page->getCollection()->map(fn ($row) => [
                'id' => (int) $row->id, 'actorName' => $row->actor_name,
                'changedAt' => CarbonImmutable::parse($row->changed_at, 'UTC')->toIso8601String(),
                'previous' => json_decode($row->previous_values, true, flags: JSON_THROW_ON_ERROR),
                'next' => json_decode($row->new_values, true, flags: JSON_THROW_ON_ERROR),
            ])->all(),
            'lastPage' => $page->lastPage(),
        ])->header('Cache-Control', 'private, no-store');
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
