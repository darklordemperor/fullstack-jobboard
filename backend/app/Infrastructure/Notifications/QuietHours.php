<?php

namespace App\Infrastructure\Notifications;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final readonly class QuietHours
{
    public function __construct(private string $key) {}

    public static function resume(object $user, bool $urgent = false): ?CarbonImmutable
    {
        if (empty($user->quiet_start) || empty($user->quiet_end) || ($urgent && $user->urgent_override)) {
            return null;
        }
        $at = CarbonImmutable::now($user->notification_timezone ?: 'Asia/Bangkok');
        $clock = $at->format('H:i');
        $from = $user->quiet_start;
        $to = $user->quiet_end;
        $inside = $from < $to ? ($clock >= $from && $clock < $to) : ($clock >= $from || $clock < $to);
        if (! $inside) {
            return null;
        }

        return ($clock >= $to ? $at->addDay() : $at)->setTimeFromTimeString($to.':00')->utc();
    }

    public static function record(object $user, object $notice, string $channel, CarbonImmutable $until): self
    {
        $key = hash('sha256', $user->id.':'.$notice->id.':'.$channel);
        DB::transaction(function () use ($user, $key, $notice, $channel, $until) {
            if (! DB::table('users')->where('id', $user->id)->whereNull('closed_at')->lockForUpdate()->first()) {
                return;
            }
            DB::table('notification_deferrals')->insertOrIgnore(['delivery_key' => $key, 'user_id' => $user->id, 'notice' => class_basename($notice), 'channel' => $channel === 'database' ? 'in_app' : 'email', 'resume_at' => $until]);

        });

        return new self($key);
    }

    public function handle(object $job, \Closure $next): void
    {
        DB::transaction(function () use ($job, $next) {
            $row = DB::table('notification_deferrals')->where('delivery_key', $this->key);
            $entry = $row->lockForUpdate()->first();
            if (! $entry || $entry->processed_at) {
                return;
            }
            $next($job);
            $row->update(['processed_at' => now('UTC')]);
        });
    }
}
