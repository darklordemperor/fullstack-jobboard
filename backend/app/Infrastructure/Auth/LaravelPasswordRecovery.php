<?php

namespace App\Infrastructure\Auth;

use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

final class LaravelPasswordRecovery
{
    public function send(string $email): void
    {
        rescue(fn () => Password::sendResetLink(['email' => strtolower(trim($email)), 'suspended_at' => null]));
    }

    /** @param array{email: string, token: string, password: string, password_confirmation: string} $credentials */
    public function reset(#[\SensitiveParameter] array $credentials): ?User
    {
        $credentials['email'] = strtolower(trim($credentials['email']));
        $credentials['suspended_at'] = null;

        $reset = DB::transaction(function () use ($credentials): ?User {
            $user = User::query()->where('email', $credentials['email'])->lockForUpdate()->first();
            if ($user === null || $user->isSuspended()) {
                return null;
            }

            $result = Password::reset($credentials, function (User $account, #[\SensitiveParameter] string $password): void {
                $account->forceFill(['password' => Hash::make($password), 'remember_token' => Str::random(60)])->save();
                $account->tokens()->delete();

                if (config('session.driver') === 'database') {
                    DB::connection(config('session.connection'))->table(config('session.table'))
                        ->where('user_id', $account->getKey())->delete();
                }
            });

            return $result === Password::PASSWORD_RESET ? $user->refresh() : null;
        }, attempts: 3);

        if ($reset !== null) {
            event(new PasswordReset($reset));
        }

        return $reset;
    }
}
