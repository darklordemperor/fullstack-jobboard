<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use App\Models\JobListing;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Throwable;

final readonly class TalentInvitations
{
    public function __construct(private InvitationStatistics $statistics) {}

    /** @param int $account The workspace owner for employers, otherwise the candidate. */
    public function page(bool $employer, int $account, array $filters, InvitationCursor $cursor): array
    {
        return $this->snapshot(fn (): array => $this->inbox($employer, $account, $filters, $cursor));
    }

    /** Rebuild missing totals for large workspaces so their next visitor does not wait. Returns how many succeeded. */
    public function warmTotals(): int
    {
        $warmed = 0;
        foreach ($this->statistics->enabled() ? $this->statistics->largeWorkspaces() : [] as $workspace) {
            try {
                $this->snapshot(fn () => $this->statistics->totals($this->filteredInvitations(true, $workspace, []), $workspace));
                $warmed++;
            } catch (Throwable $error) {
                report($error);
            }
        }

        return $warmed;
    }

    /** Returns null for an unknown invitation and false when it can no longer be answered. */
    public function decide(bool $employer, int $account, int $member, int $listing, string $status): ?bool
    {
        return DB::transaction(function () use ($employer, $account, $member, $listing, $status): ?bool {
            $row = $this->scope($employer, $account)->where('membership_id', $member)->where('listing_id', $listing)->lockForUpdate()->first(['i.status', 'i.invited_at']);
            if ($row === null) {
                return null;
            }
            if ($row->status !== 'pending' || ! CarbonImmutable::parse($row->invited_at, 'UTC')->addDays(14)->isFuture() || ! JobListing::query()->acceptingApplications()->whereKey($listing)->exists()) {
                return false;
            }
            DB::table('talent_invitations')->where(['membership_id' => $member, 'listing_id' => $listing])->update(['status' => $status, 'responded_at' => now('UTC')]);

            return true;
        }, 3);
    }

    /** Keep cache revisions, aggregates and page rows on one snapshot. */
    private function snapshot(Closure $read): mixed
    {
        return DB::transaction(function () use ($read): mixed {
            if (DB::getDriverName() === 'pgsql' && DB::transactionLevel() === 1) {
                DB::statement('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
            }

            return $read();
        });
    }

    private function scope(bool $employer, int $account, bool $ordered = true): Builder
    {
        $query = $ordered ? DB::table('talent_invitations as i')->join('talent_memberships as m', 'm.id', '=', 'i.membership_id') : DB::table('talent_memberships as m')->join('talent_invitations as i', 'm.id', '=', 'i.membership_id');

        return $query->where($employer ? 'm.owner_id' : 'm.candidate_id', $account)->where('m.expires_at', '>', now('UTC'));
    }

    private function inbox(bool $employer, int $account, array $filters, InvitationCursor $cursor): array
    {
        $base = $this->filteredInvitations($employer, $account, $filters);
        $mysql = DB::getDriverName() === 'mysql';
        $sharedTotals = $employer && empty($filters['name']) && empty($filters['listing']) && empty($filters['date']);
        $groups = $this->statistics->totals($base, $sharedTotals ? $account : null);
        $nextRefresh = null;
        foreach ($groups as $group) {
            $expiry = $this->expiry($group->membership_end, $group->status === 'pending' ? $group->first_sent : null, $group->first_deadline);
            $nextRefresh = $nextRefresh?->min($expiry) ?? $expiry;
        }
        $counts = array_replace(array_fill_keys(['pending', 'accepted', 'declined', 'cancelled', 'expired'], 0), $groups->pluck('total', 'status')->all());
        // Seek by invitation time only for large result sets. Sparse filters favor membership lookup.
        if ($mysql && ($counts[$filters['status'] ?? ''] ?? array_sum($counts)) >= 5000) {
            $base = $this->filteredInvitations($employer, $account, $filters, true)->forceIndex('invitation_page_idx');
        }
        $rows = DB::query()->fromSub($base, 'invites');
        if (! empty($filters['status'])) {
            $rows->where('status', $filters['status']);
        }
        $total = ! empty($filters['status']) ? $counts[$filters['status']] : array_sum($counts);
        $last = max(1, (int) ceil($total / 20));
        $page = min($last, (int) ($filters['page'] ?? 1));
        $seek = isset($filters['cursor']) && $page === (int) ($filters['page'] ?? 1);
        if (isset($filters['cursor'])) {
            $cursor->seek($seek ? $rows : clone $rows, $filters['cursor'], (int) ($filters['page'] ?? 1));
        }
        $slice = $rows->when(DB::getDriverName() === 'pgsql', fn ($q) => $q->orderByRaw('invited_at DESC NULLS LAST'), fn ($q) => $q->orderByDesc('invited_at'))->orderByDesc('member')->orderByDesc('listing')->forPage($seek ? 1 : $page, 20);
        $records = DB::query()->fromSub($slice, 'page_rows')->join('users as u', 'u.id', '=', 'page_rows.person')->join('job_listings as j', 'j.id', '=', 'page_rows.listing')
            ->when(DB::getDriverName() === 'pgsql', fn ($q) => $q->orderByRaw('page_rows.invited_at DESC NULLS LAST'), fn ($q) => $q->orderByDesc('page_rows.invited_at'))->orderByDesc('page_rows.member')->orderByDesc('page_rows.listing')
            ->get(['page_rows.*', 'u.name', 'j.title']);
        $items = $records->map(function ($r) {
            $sent = $r->invited_at ? CarbonImmutable::parse($r->invited_at, 'UTC') : null;
            $expires = $sent ? $this->expiry($r->expires_at, $r->invited_at, $r->application_deadline) : null;

            return ['invitedAt' => $sent?->toISOString(), 'expiresAt' => $expires?->toISOString(), 'member' => $r->member, 'listing' => $r->listing, 'name' => $r->name, 'title' => $r->title, 'status' => $r->status, 'applied' => $r->application !== null];
        });

        return ['nextCursor' => $page < $last && $records->isNotEmpty() ? $cursor->encode($records->last(), $page + 1) : null, 'nextRefreshAt' => $nextRefresh?->toISOString(), 'items' => $items, 'counts' => $counts, 'applied' => $groups->sum('applied'), 'page' => $page, 'lastPage' => $last];
    }

    private function filteredInvitations(bool $employer, int $account, array $filters, bool $ordered = false): Builder
    {
        $mysql = DB::getDriverName() === 'mysql';
        $person = $employer ? 'm.candidate_id' : 'm.owner_id';
        $jobs = JobListing::query()->acceptingApplications()->select('id', 'application_deadline');
        if ($employer) {
            $jobs->where('employer_id', $account)->distinct();
        }
        $base = $this->scope($employer, $account, $ordered)
            ->when(! empty($filters['listing']), fn ($q) => $q->join('job_listings as j', 'j.id', '=', 'i.listing_id'))
            ->when(! empty($filters['name']), fn ($q) => $q->join('users as u', 'u.id', '=', $person))
            ->leftJoinSub($jobs, 'open_jobs', 'open_jobs.id', '=', 'i.listing_id')
            ->leftJoin($mysql ? DB::raw('job_applications as a FORCE INDEX (invitation_conversion_idx)') : 'job_applications as a', fn ($q) => $q->on('a.job_listing_id', '=', 'i.listing_id')->on('a.applicant_id', '=', 'm.candidate_id')->on('a.created_at', '>=', 'i.invited_at'))
            ->select(['i.membership_id as member', 'i.listing_id as listing', 'i.invited_at', 'm.expires_at', 'open_jobs.application_deadline', $person.' as person', 'a.id as application'])
            ->selectRaw("CASE WHEN i.status = 'pending' AND (i.invited_at IS NULL OR i.invited_at <= ? OR open_jobs.id IS NULL) THEN 'expired' ELSE i.status END as status", [now('UTC')->subDays(14)]);
        foreach (['name' => 'u.name', 'listing' => 'j.title'] as $field => $column) {
            if (! empty($filters[$field])) {
                $base->whereLike($column, '%'.$filters[$field].'%');
            }
        }
        if (! empty($filters['date'])) {
            $start = CarbonImmutable::parse($filters['date'], 'Asia/Bangkok')->utc();
            $base->where('i.invited_at', '>=', $start)->where('i.invited_at', '<', $start->addDay());
        }

        // Keep multi-tenant totals scoped to the selected memberships before probing invitations.
        if ($mysql) {
            $base->columns[0] = DB::raw('STRAIGHT_JOIN i.membership_id as member');
            if (! $ordered && $employer && empty($filters['name'])) {
                $base->forceIndex('pool_page_idx');
            }
        }

        return $base;
    }

    private function expiry(string $membershipEnd, ?string $sent, ?string $deadline): CarbonImmutable
    {
        $end = CarbonImmutable::parse($membershipEnd, 'UTC');
        if ($sent === null) {
            return $end;
        }
        $end = $end->min(CarbonImmutable::parse($sent, 'UTC')->addDays(14));

        return $deadline === null ? $end : $end->min(CarbonImmutable::parse($deadline, JobListingDeadline::TIME_ZONE)->addDay()->utc());
    }
}
