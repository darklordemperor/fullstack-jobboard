<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Admin\ValueObjects\AdminClosureMonth;
use App\Domain\Auth\Enums\EmployerClosureReason;
use Illuminate\Support\Facades\DB;

/** Keeps numbers about closed employer accounts for statistics, without a link to the account. */
final class EmployerClosureTotals
{
    private const array TEMPLATES = [
        'job_listing_templates' => 'employer_id', 'onboarding_templates' => 'employer_id',
        'recruiting_message_templates' => 'owner_id', 'rubric_templates' => 'owner_id',
    ];

    /** @return array<string, int> */
    public function measure(int $employer): array
    {
        $scores = DB::table('interview_feedback as f')->join('interviews as i', 'i.id', '=', 'f.interview_id')
            ->join('job_applications as a', 'a.id', '=', 'i.job_application_id')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
            ->where('j.employer_id', $employer)->selectRaw('count(*) as entries, coalesce(sum(f.score), 0) as total')->first();

        return [
            'accounts' => 1,
            'team_members' => DB::table('recruiting_team_members')->where('owner_id', $employer)->where('status', 'active')->count(),
            'score_count' => (int) $scores->entries,
            'score_sum' => (int) $scores->total,
            'talent_pool' => DB::table('talent_memberships')->where('owner_id', $employer)->where('expires_at', '>', now('UTC'))->count(),
            'templates' => array_sum(array_map(static fn (string $table, string $owner): int => DB::table($table)->where($owner, $employer)->count(),
                array_keys(self::TEMPLATES), self::TEMPLATES)),
            'draft_listings' => DB::table('job_listings')->where('employer_id', $employer)->where('status', 'draft')->count(),
        ];
    }

    /** @param array<string, int> $figures */
    public function add(array $figures, EmployerClosureReason $reason): void
    {
        $key = ['month' => now('UTC')->format('Y-m'), 'reason' => $reason->value];
        if (DB::table('employer_closure_totals')->where($key)->incrementEach($figures) === 0) {
            DB::table('employer_closure_totals')->insertOrIgnore($key);
            DB::table('employer_closure_totals')->where($key)->incrementEach($figures);
        }
    }

    /** @return list<AdminClosureMonth> Newest first; months without a closure are left out. */
    public function since(string $month): array
    {
        return DB::table('employer_closure_totals')->where('month', '>=', $month)->orderByDesc('month')->orderBy('reason')->get()
            ->groupBy('month')->map(static fn ($rows, string $month): AdminClosureMonth => new AdminClosureMonth(
                month: $month,
                accounts: (int) $rows->sum('accounts'),
                reasons: $rows->mapWithKeys(static fn (object $row): array => [$row->reason => (int) $row->accounts])->all(),
                teamMembers: (int) $rows->sum('team_members'),
                feedbackCount: (int) $rows->sum('score_count'),
                averageScore: $rows->sum('score_count') > 0 ? round($rows->sum('score_sum') / $rows->sum('score_count'), 1) : null,
                talentPool: (int) $rows->sum('talent_pool'),
                templates: (int) $rows->sum('templates'),
                draftListings: (int) $rows->sum('draft_listings'),
            ))->values()->all();
    }
}
