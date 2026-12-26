<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Ends every way into an account and removes what identifies its owner. */
final class ClosedAccount
{
    public const string NAME = 'Closed account';

    public static function erase(User $user, string $name = self::NAME): void
    {
        foreach (['deadline_deliveries', 'notification_deferrals', 'planning_preferences', 'push_subscriptions', 'two_factor_credentials'] as $table) {
            DB::table($table)->where('user_id', $user->id)->delete();
        }
        DB::table('company_follows')->where('user_id', $user->id)->orWhere('employer_id', $user->id)->delete();
        DB::table('profile_contacts')->where('candidate_id', $user->id)->orWhere('employer_id', $user->id)->delete();
        $user->notifications()->delete();
        $user->tokens()->delete();
        DB::table('password_reset_tokens')->where('email', $user->email)->delete();
        if (config('session.driver') === 'database') {
            DB::connection(config('session.connection'))->table(config('session.table'))->where('user_id', $user->id)->delete();
        }
        $user->forceFill([
            'track_recent' => false, 'last_active_on' => null, 'closed_at' => now(), 'suspended_at' => now(), 'name' => $name,
            'email' => Str::uuid().'@closed.invalid', 'password' => Str::random(64),
            'remember_token' => null, 'email_verified_at' => null,
        ])->save();
    }
}
