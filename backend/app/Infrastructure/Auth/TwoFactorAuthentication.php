<?php

namespace App\Infrastructure\Auth;

use App\Application\Auth\Contracts\TwoFactorVerifier;
use App\Models\TwoFactorCredential;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;

final class TwoFactorAuthentication implements TwoFactorVerifier
{
    private const int RECOVERY_CODES = 8;

    /** Wrong codes allowed for one account in 15 minutes, from any address. */
    private const int WRONG_CODES = 10;

    public function isEnabled(int $userId): bool
    {
        return TwoFactorCredential::query()->whereKey($userId)->whereNotNull('confirmed_at')->exists();
    }

    /** Whether this account has to turn on two-factor sign-in before it can be used. */
    public function mustSetUp(int $userId, ?string $role): bool
    {
        return $role === 'admin' && config('auth.require_admin_two_factor') && ! $this->isEnabled($userId);
    }

    public function recoveryCodesLeft(int $userId): int
    {
        return count(TwoFactorCredential::query()->find($userId)?->recovery_codes ?? []);
    }

    /**
     * Prepares a new secret. Two-factor sign-in starts only after a code confirms it.
     *
     * @return array{secret: string, url: string}|null null when it is already on
     */
    public function prepare(User $user): ?array
    {
        $secret = TimeBasedCode::newSecret();
        $prepared = DB::transaction(function () use ($user, $secret): bool {
            User::query()->whereKey($user->getKey())->lockForUpdate()->firstOrFail();
            if ($this->isEnabled($user->id)) {
                return false;
            }
            TwoFactorCredential::query()->updateOrCreate(['user_id' => $user->id], [
                'secret' => $secret, 'recovery_codes' => null, 'last_used_step' => null,
            ]);

            return true;
        }, attempts: 3);
        if (! $prepared) {
            return null;
        }
        $issuer = (string) config('app.name');

        return ['secret' => $secret, 'url' => sprintf(
            'otpauth://totp/%s:%s?secret=%s&issuer=%s',
            rawurlencode($issuer), rawurlencode($user->email), $secret, rawurlencode($issuer),
        )];
    }

    /** @return list<string>|null the recovery codes, readable only now, or null for a wrong code */
    public function confirm(int $userId, #[\SensitiveParameter] string $code): ?array
    {
        $codes = [];
        for ($count = 0; $count < self::RECOVERY_CODES; $count++) {
            $codes[] = implode('-', str_split(strtolower(substr(TimeBasedCode::newSecret(), 0, 10)), 5));
        }

        $confirmed = $this->attempt($userId, $code, confirmed: false, change: static function (TwoFactorCredential $credential) use ($codes): void {
            $credential->confirmed_at = now();
            $credential->recovery_codes = array_map(self::recoveryHash(...), $codes);
        });

        return $confirmed ? $codes : null;
    }

    public function verify(int $userId, #[\SensitiveParameter] string $code): bool
    {
        return $this->attempt($userId, $code, confirmed: true);
    }

    public function disable(int $userId): bool
    {
        return TwoFactorCredential::query()->whereKey($userId)->delete() > 0;
    }

    /** @param (\Closure(TwoFactorCredential): void)|null $change */
    private function attempt(int $userId, string $code, bool $confirmed, ?\Closure $change = null): bool
    {
        $limit = "two-factor:{$userId}";
        if (RateLimiter::tooManyAttempts($limit, self::WRONG_CODES)) {
            return false;
        }

        // The lock stops two requests from using the same code.
        $accepted = DB::transaction(static function () use ($userId, $code, $confirmed, $change): bool {
            $credential = TwoFactorCredential::query()->whereKey($userId)->lockForUpdate()->first();
            if ($credential === null || ($credential->confirmed_at !== null) !== $confirmed || ! self::spend($credential, $code)) {
                return false;
            }
            if ($change !== null) {
                $change($credential);
            }

            return $credential->save();
        }, attempts: 3);

        if ($accepted) {
            RateLimiter::clear($limit);
        } else {
            RateLimiter::hit($limit, 900);
        }

        return $accepted;
    }

    private static function spend(TwoFactorCredential $credential, string $code): bool
    {
        $code = strtolower(preg_replace('/[\s-]+/', '', $code) ?? '');
        if (preg_match('/^\d{6}$/', $code) === 1) {
            $step = TimeBasedCode::matchingStep($credential->secret, $code, now()->getTimestamp());
            if ($step === null || $step <= ($credential->last_used_step ?? 0)) {
                return false;
            }
            $credential->last_used_step = $step;

            return true;
        }

        $codes = $credential->recovery_codes ?? [];
        $left = array_values(array_diff($codes, [self::recoveryHash($code)]));
        $credential->recovery_codes = $left;

        return count($left) < count($codes);
    }

    private static function recoveryHash(#[\SensitiveParameter] string $code): string
    {
        return hash('sha256', str_replace('-', '', $code));
    }
}
