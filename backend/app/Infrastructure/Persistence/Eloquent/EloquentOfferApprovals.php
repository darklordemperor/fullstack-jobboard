<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\OfferApprovals;
use Illuminate\Support\Facades\DB;

final class EloquentOfferApprovals implements OfferApprovals
{
    public function latest(int $application): ?array
    {
        $row = DB::table('offer_approvals')->where('job_application_id', $application)->latest('id')->first();

        return $row ? ['id' => (int) $row->id, 'terms' => $row->terms, 'expiresAt' => $row->expires_at, 'status' => $row->status, 'reason' => $row->reason] : null;
    }

    public function draft(int $application, int $actor, string $terms, ?string $expires): void
    {
        DB::transaction(function () use ($application, $actor, $terms, $expires) {
            $app = DB::table('job_applications')->where('id', $application)->lockForUpdate()->first();
            if ($app->status !== 'shortlisted') {
                throw new \DomainException('Only shortlisted candidates can receive an offer.');
            }
            $current = $this->latest($application);
            if (($current['status'] ?? null) === 'pending') {
                if ($current['terms'] === $terms && $current['expiresAt'] === $expires) {
                    return;
                }
                throw new \DomainException('An offer is already waiting for review.');
            }
            DB::table('offer_approvals')->insert(['job_application_id' => $application, 'author_id' => $actor, 'terms' => $terms, 'expires_at' => $expires, 'status' => 'pending']);
        });
    }

    public function resolve(int $application, int $approval, bool $approve, ?string $reason, \Closure $send): void
    {
        DB::transaction(function () use ($application, $approval, $approve, $reason, $send) {
            $row = DB::table('offer_approvals')->where('id', $approval)->where('job_application_id', $application)->lockForUpdate()->first();
            $next = $approve ? 'approved' : 'returned';
            if ($row && $row->status === $next) {
                return;
            }
            if (! $row || $row->status !== 'pending') {
                throw new \DomainException('The review is no longer pending.');
            }
            if ($approve) {
                $send($row->terms, $row->expires_at);
            }
            DB::table('offer_approvals')->where('id', $row->id)->update(['status' => $next, 'reason' => $reason]);
        }, 3);
    }
}
