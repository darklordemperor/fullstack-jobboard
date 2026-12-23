<?php

use App\Http\Controllers\Api\TalentResponsesController;
use App\Infrastructure\Persistence\Eloquent\TalentInvitations;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

require __DIR__.'/BenchmarkBoot.php';
verifyBenchmark(config('cache.invitation_statistics'), 'Enable INVITATION_STATISTICS and install the version triggers');
$owner = User::whereEmail('large@example.test')->firstOrFail();
$member = DB::table('talent_memberships')->where('owner_id', $owner->id)->first();
$invite = DB::table('talent_invitations')->where('membership_id', $member->id);
$original = $invite->first();
verifyBenchmark($original->status === 'pending', 'Use clean scale fixtures');
$request = Request::create('/api/v1/employer/talent/invitations');
$request->setUserResolver(fn () => $owner);
$read = fn () => app(TalentResponsesController::class)->index($request)->getData(true)['data'];
$before = $read();
$pageRead = fn (array $params) => app(TalentResponsesController::class)->index($request->duplicate($params))->getData(true)['data'];
$anchor = $pageRead(['page' => 4000]);
$start = hrtime(true);
$offset = $pageRead(['page' => 4001]);
$offsetTime = round((hrtime(true) - $start) / 1e6, 2);
$start = hrtime(true);
$seek = $pageRead(['page' => 4001, 'cursor' => $anchor['nextCursor']]);
$seekTime = round((hrtime(true) - $start) / 1e6, 2);
verifyBenchmark(count($seek['items']) === 20 && $seek['items'] === $offset['items'], 'cursor matches deep offset page');
echo "page 4001 offset {$offsetTime}ms cursor {$seekTime}ms".PHP_EOL;
$total = $before['counts']['pending'];
$members = DB::table('talent_memberships')->where('id', $member->id);
$jobs = DB::table('job_listings')->where('id', $original->listing_id);
$applications = DB::table('job_applications')->where('id', $member->application_id);
$created = $applications->value('created_at');
try {
    DB::beginTransaction();
    $invite->update(['status' => 'accepted']);
    verifyBenchmark($read()['counts']['accepted'] === 1, 'nested transaction must see its own writes');
    DB::rollBack();
    verifyBenchmark($read()['counts'] === $before['counts'], 'rollback');
    $invite->update(['status' => 'declined']);
    $start = hrtime(true);
    DB::enableQueryLog();
    $after = $read();
    $elapsed = round((hrtime(true) - $start) / 1e6, 2);
    $queries = collect(DB::getQueryLog())->filter(fn ($q) => str_contains($q['query'], 'membership_end'));
    DB::disableQueryLog();
    verifyBenchmark($queries->count() === 1 && str_contains($queries->first()['query'], 'between') && in_array(9999, $queries->first()['bindings'], true), 'refresh the first membership range only');
    echo "after decision {$elapsed}ms, ".$queries->count().' aggregate queries'.PHP_EOL;
    verifyBenchmark($after['counts']['declined'] === 1 && $after['counts']['pending'] === $total - 1, 'decision');
    $invite->update(['status' => 'pending', 'invited_at' => now()->subDays(14)->addMinute()]);
    verifyBenchmark($read()['counts']['pending'] === $total, 'pending before expiry');
    Date::setTestNow(now()->addMinutes(2));
    verifyBenchmark($read()['counts']['expired'] === 1, 'expired without writes');
    Date::setTestNow();
    $members->update(['expires_at' => now()->subDay()]);
    verifyBenchmark(array_sum($read()['counts']) === $total - 1, 'consent expiry');
    $members->update(['expires_at' => $member->expires_at]);
    $applications->update(['created_at' => now()]);
    verifyBenchmark($read()['applied'] === $before['applied'] + 1, 'conversion');
    $jobs->update(['status' => 'closed']);
    verifyBenchmark($read()['counts']['expired'] === $total, 'closed listing');
} finally {
    Date::setTestNow();
    if (DB::transactionLevel()) {
        DB::rollBack();
    }
    $invite->update(['status' => $original->status, 'invited_at' => $original->invited_at]);
    $members->update(['expires_at' => $member->expires_at]);
    $applications->update(['created_at' => $created]);
    $jobs->update(['status' => 'published']);
}
verifyBenchmark($read()['counts'] === $before['counts'], 'restored counts');
echo 'Version and expiry checks passed'.PHP_EOL;

// A fresh generation empties every range, as a listing change would.
$reset = fn () => DB::table('invitation_versions')->where(['owner_id' => 0, 'part' => 0])->update(['revision' => Str::uuid()->toString()]);
$time = function (Closure $work): float {
    $start = hrtime(true);
    $work();

    return round((hrtime(true) - $start) / 1e6, 2);
};
$large = DB::table('invitation_versions')->where('owner_id', $owner->id)->count() > 10 ? 1 : 0;
$reset();
$cold = $time($read);
$reset();
$warm = $time(fn () => verifyBenchmark(app(TalentInvitations::class)->warmTotals() === $large, 'large workspaces'));
$next = $time(fn () => verifyBenchmark($read()['counts'] === $before['counts'], 'warmed counts'));
echo "cold {$cold}ms, background refresh {$warm}ms, next read {$next}ms".PHP_EOL;
