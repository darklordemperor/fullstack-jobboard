<?php

namespace App\Infrastructure\Persistence\Eloquent;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

final class InvitationStatistics
{
    public function totals(Builder $base): Collection
    {
        return DB::query()->fromSub($base, 'invites')->selectRaw('status, count(*) as total, count(application) as applied, min(expires_at) as membership_end, min(invited_at) as first_sent, min(application_deadline) as first_deadline')->groupBy('status')->get();
    }
}
