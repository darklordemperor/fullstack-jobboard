<?php

namespace App\Infrastructure\Auth;

use App\Infrastructure\Notifications\PushReminders;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** Lists and ends sign-ins. Only the database session driver can look them up by account. */
final class UserSessions
{
    private const array BROWSERS = [
        'Edge' => '/Edg(e|A|iOS)?\//', 'Opera' => '/OPR\/|Opera/', 'Samsung Internet' => '/SamsungBrowser\//',
        'Firefox' => '/Firefox\/|FxiOS\//', 'Chrome' => '/Chrome\/|CriOS\//', 'Safari' => '/Safari\//',
    ];

    private const array SYSTEMS = [
        'iPhone' => '/iPhone/', 'iPad' => '/iPad/', 'Android' => '/Android/',
        'Windows' => '/Windows/', 'macOS' => '/Macintosh/', 'ChromeOS' => '/CrOS/', 'Linux' => '/Linux/',
    ];

    /** @return list<array{id: string, current: bool, browser: string|null, system: string|null, ipAddress: string|null, lastActiveAt: string}> */
    public function list(int $userId, string $currentId): array
    {
        if (! $this->supported()) {
            return [];
        }

        return $this->active($userId)->orderByDesc('last_activity')->limit(50)
            ->get(['id', 'ip_address', 'user_agent', 'last_activity'])
            ->map(static fn (object $session): array => [
                'id' => self::publicId($session->id),
                'current' => $session->id === $currentId,
                'browser' => self::match(self::BROWSERS, (string) $session->user_agent),
                'system' => self::match(self::SYSTEMS, (string) $session->user_agent),
                'ipAddress' => $session->ip_address,
                'lastActiveAt' => gmdate('Y-m-d\TH:i:s\Z', (int) $session->last_activity),
            ])
            ->sortByDesc('current')->values()->all();
    }

    /** @return bool false when the session is unknown, already over or the current one */
    public function end(int $userId, string $publicId, string $currentId): bool
    {
        if (! $this->supported()) {
            return false;
        }
        $id = $this->active($userId)->where('id', '!=', $currentId)->pluck('id')
            ->first(static fn (string $id): bool => hash_equals(self::publicId($id), $publicId));

        $ended = $id !== null && $this->table()->where('user_id', $userId)->where('id', $id)->delete() > 0;
        if ($ended) {
            PushReminders::forget($userId);
        }

        return $ended;
    }

    public function endOthers(int $userId, string $currentId): int
    {
        PushReminders::forget($userId);

        return $this->supported()
            ? $this->table()->where('user_id', $userId)->where('id', '!=', $currentId)->delete()
            : 0;
    }

    private function supported(): bool
    {
        return config('session.driver') === 'database';
    }

    private function table(): Builder
    {
        return DB::connection(config('session.connection'))->table(config('session.table'));
    }

    private function active(int $userId): Builder
    {
        return $this->table()->where('user_id', $userId)
            ->where('last_activity', '>=', now()->subMinutes((int) config('session.lifetime'))->getTimestamp());
    }

    /** The real ID would let a reader take over the session, so only its hash leaves the server. */
    private static function publicId(#[\SensitiveParameter] string $id): string
    {
        return hash('sha256', $id);
    }

    /** @param array<string, string> $patterns */
    private static function match(array $patterns, string $userAgent): ?string
    {
        return array_find_key($patterns, static fn (string $pattern): bool => preg_match($pattern, $userAgent) === 1);
    }
}
