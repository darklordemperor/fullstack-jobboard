<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class TalentConsents
{
    public function active(int $candidate): array
    {
        return DB::table('talent_memberships as m')->join('users as u', 'u.id', '=', 'm.owner_id')
            ->where('candidate_id', $candidate)->where('expires_at', '>', now('UTC'))->orderBy('expires_at')
            ->get(['m.id', 'u.name', 'm.expires_at', 'm.consented_at'])->map(function ($row) {
                $expires = CarbonImmutable::parse($row->expires_at, 'UTC');
                $since = $row->consented_at ? CarbonImmutable::parse($row->consented_at, 'UTC') : $expires->subDays(90);

                return ['id' => $row->id, 'employer' => $row->name, 'since' => $since->toISOString(), 'expires' => $expires->toISOString(), 'days' => (int) ceil(now('UTC')->diffInDays($expires))];
            })->all();
    }

    /** Renew or withdraw one membership. Returns false when the candidate has no such active membership. */
    public function manage(int $candidate, int $member, bool $renew): bool
    {
        return DB::transaction(function () use ($candidate, $member, $renew): bool {
            $row = DB::table('talent_memberships')->where('candidate_id', $candidate)->where('id', $member)->where('expires_at', '>', now('UTC'));
            if (! (clone $row)->lockForUpdate()->first()) {
                return false;
            }
            if ($renew) {
                $row->update(['consented_at' => now('UTC'), 'expires_at' => now('UTC')->addDays(90)]);
            } else {
                $row->delete();
            }

            return true;
        });
    }

    /**
     * Read, give or withdraw consent for the employer of one application.
     *
     * @param  bool|null  $join  Null only reads the current consent.
     * @return array{expires: ?string}|null Null when the application is not the candidate's.
     */
    public function forApplication(int $candidate, int $application, ?bool $join): ?array
    {
        return DB::transaction(function () use ($candidate, $application, $join): ?array {
            $owner = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
                ->where('a.id', $application)->where('a.applicant_id', $candidate)->lockForUpdate()->value('j.employer_id');
            if (! $owner) {
                return null;
            }
            $pair = ['candidate_id' => $candidate, 'owner_id' => $owner];
            $members = DB::table('talent_memberships')->where($pair);
            if ($join === false) {
                $members->delete();
            }
            if ($join === true) {
                (clone $members)->where('expires_at', '<=', now('UTC'))->delete();
                DB::table('talent_memberships')->insertOrIgnore($pair + ['application_id' => $application, 'consented_at' => now('UTC'), 'expires_at' => now('UTC')->addDays(90)]);
            }
            $expiry = $members->where('expires_at', '>', now('UTC'))->value('expires_at');

            return ['expires' => $expiry ? CarbonImmutable::parse($expiry, 'UTC')->toISOString() : null];
        });
    }
}
