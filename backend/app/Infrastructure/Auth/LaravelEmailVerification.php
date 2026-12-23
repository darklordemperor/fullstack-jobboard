<?php

namespace App\Infrastructure\Auth;

use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Support\Facades\DB;

final class LaravelEmailVerification
{
    public function send(int $userId): void
    {
        $user = User::query()->find($userId);
        if ($user !== null && ! $user->isSuspended() && ! $user->hasVerifiedEmail()) {
            $user->sendEmailVerificationNotification();
        }
    }

    public function verify(int $userId, string $hash): bool
    {
        $verified = DB::transaction(function () use ($userId, $hash): User|bool {
            $user = User::query()->lockForUpdate()->find($userId);
            if ($user === null || $user->isSuspended() || ! hash_equals(hash('sha256', $user->getEmailForVerification()), $hash)) {
                return false;
            }

            if ($user->hasVerifiedEmail()) {
                return true;
            }

            return $user->markEmailAsVerified() ? $user : false;
        }, attempts: 3);

        if ($verified instanceof User) {
            event(new Verified($verified));
        }

        return $verified !== false;
    }
}
