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
}
