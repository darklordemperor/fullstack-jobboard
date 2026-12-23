<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class NotificationHistory
{
    public function page(User $user, ?string $type, int $perPage): LengthAwarePaginator
    {
        return $user->notifications()
            ->when($type !== null, fn ($query) => DB::getDriverName() === 'pgsql' ? $query->whereRaw("data::jsonb->>'type' = ?", [$type]) : $query->where('data->type', $type))
            ->orderByDesc('id')
            ->paginate($perPage);
    }

    public function deferred(int $user, array $filters): LengthAwarePaginator
    {
        $query = DB::table('notification_deferrals')->where('user_id', $user);
        foreach (['channel', 'outcome'] as $key) {
            if (isset($filters[$key])) {
                $query->where($key, $filters[$key]);
            }
        }
        if (isset($filters['date'])) {
            $start = CarbonImmutable::parse($filters['date'], 'Asia/Bangkok')->utc();
            $query->where('resume_at', '>=', $start)->where('resume_at', '<', $start->addDay());
        }

        return $query->latest('id')->paginate(20, ['id', 'notice', 'channel', 'resume_at', 'processed_at', 'outcome', 'failed_at'], page: (int) ($filters['page'] ?? 1));
    }
}
