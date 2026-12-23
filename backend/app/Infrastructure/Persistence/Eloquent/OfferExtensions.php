<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Repositories\JobApplicationTimeline;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Support\Facades\DB;

/**
 * Every method returns null when the offer is not the account's, and throws
 * a DomainException when the offer is no longer in a state that allows it.
 */
final readonly class OfferExtensions
{
    public function __construct(private JobApplicationTimeline $timeline) {}

    /** @return array{status: ?string, until: ?string}|null */
    public function show(int $account, bool $candidate, string $offer): ?array
    {
        return DB::transaction(function () use ($account, $candidate, $offer): ?array {
            $row = $this->pending($account, $candidate, $offer);

            return $row === null ? null : $this->result($row->extension_status, $row->requested_until);
        }, 3);
    }

    /** @return array{status: ?string, until: ?string}|null */
    public function request(int $candidate, string $offer, int $days): ?array
    {
        return DB::transaction(function () use ($candidate, $offer, $days): ?array {
            $row = $this->pending($candidate, true, $offer);
            if ($row === null) {
                return null;
            }
            if ($row->extension_status) {
                throw new DomainException('An extension was already requested.');
            }
            $until = CarbonImmutable::parse($row->expires_at, 'UTC')->addDays($days);

            return $this->save($row, $offer, ['extension_status' => 'requested', 'requested_until' => $until->format('Y-m-d H:i:s.u')], $until);
        }, 3);
    }

    /**
     * @param  'approved'|'rejected'  $decision
     * @return array{status: ?string, until: ?string}|null
     */
    public function decide(int $employer, string $offer, string $decision): ?array
    {
        return DB::transaction(function () use ($employer, $offer, $decision): ?array {
            $row = $this->pending($employer, false, $offer);
            if ($row === null) {
                return null;
            }
            if ($row->extension_status !== 'requested') {
                throw new DomainException('No extension is waiting for a decision.');
            }
            $changes = ['extension_status' => $decision] + ($decision === 'approved' ? ['expires_at' => $row->requested_until] : []);

            return $this->save($row, $offer, $changes, CarbonImmutable::parse($row->requested_until, 'UTC'));
        }, 3);
    }

    /** Lock the application before its offer, matching the order used by offer responses. */
    private function pending(int $account, bool $candidate, string $offer): ?object
    {
        $application = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
            ->join('job_offers as o', 'o.job_application_id', '=', 'a.id')->where('o.offer_key', $offer)
            ->where($candidate ? 'a.applicant_id' : 'j.employer_id', $account)->select('a.id')->lockForUpdate()->first();
        if ($application === null) {
            return null;
        }
        $row = DB::table('job_offers')->where('offer_key', $offer)->lockForUpdate()->first();
        if ($row->status !== 'pending' || ! $row->expires_at || ! CarbonImmutable::parse($row->expires_at, 'UTC')->gt(CarbonImmutable::now('UTC'))) {
            throw new DomainException('The offer is no longer pending.');
        }

        return $row;
    }

    private function save(object $row, string $offer, array $changes, CarbonImmutable $until): array
    {
        DB::table('job_offers')->where('offer_key', $offer)->update($changes);
        $this->timeline->record($row->job_application_id, 'offer_extension_'.$changes['extension_status'], CarbonImmutable::now('UTC'), $until);

        return $this->result($changes['extension_status'], $until->format('Y-m-d H:i:s.u'));
    }

    private function result(?string $status, ?string $until): array
    {
        return ['status' => $status, 'until' => $until ? CarbonImmutable::parse($until, 'UTC')->toISOString() : null];
    }
}
