<?php

use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Symfony\Component\Process\Process;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
function verifyBenchmark(bool $condition, string $message): void
{
    if (! $condition) {
        throw new RuntimeException($message);
    }
}
verifyBenchmark($app->environment('testing') && config('database.default') === 'mysql'
&& DB::connection()->getConfig('host') === 'bench-mysql' && DB::connection()->getDatabaseName() === 'ranking_bench'
&& config('database.redis.default.host') === 'bench-redis' && config('database.redis.cache.host') === 'bench-redis'
&& config('queue.default') === 'redis' && config('cache.default') === 'redis', 'Use compose.benchmark.yml');
verifyBenchmark(DB::select('SHOW TABLES') === [], 'Use a fresh project');
verifyBenchmark(Artisan::call('migrate', ['--force' => true]) === 0, Artisan::output());
$queries = 0;
DB::listen(function () use (&$queries) {
    $queries++;
});
$owner = User::factory()->create(['role' => 'employer']);
$user = User::factory()->create(['role' => 'jobseeker']);
DB::table('career_profiles')->insert(['jobseeker_id' => $user->id, 'details' => json_encode(['skills' => ['Laravel']])]);
$row = JobListing::factory()->published()->make(['employer_id' => $owner->id, 'title' => 'General', 'description' => str_repeat('General ', 30)])->getAttributes();
$service = app(JobRecommendations::class);
foreach ([10000, 100000] as $size) {
    $remaining = $size - 1 - JobListing::count();
    while ($remaining > 0) {
        $count = min($remaining, 250);
        DB::table('job_listings')->insert(array_fill(0, $count, $row));
        $remaining -= $count;
    }
    $best = JobListing::factory()->published()->create(['title' => 'Laravel', 'employer_id' => $owner->id, 'published_at' => now()]);

    $stats = [];
    for ($i = 0; $i < 5; $i++) {
        foreach (['cold', 'warm'] as $mode) {
            memory_reset_peak_usage();
            $queries = 0;
            $start = hrtime(true);
            $items = $service->forCandidate($user->id, $mode === 'cold');
            $stats[$mode][] = [(hrtime(true) - $start) / 1e6, $queries, memory_get_peak_usage(true) / 1048576];
            $baseline ??= $items;
            verifyBenchmark($items === $baseline && $items[0]['id'] === $best->id && in_array('skills', $items[0]['reasons'], true), 'Ranking changed');
        }
    }
    unset($baseline);
    foreach ($stats as $mode => $values) {
        $times = array_column($values, 0);
        sort($times);
        printf("%d %s ms=%s median=%.2f p95=%.2f queries=%s peakMiB=%.1f\n", $size, $mode, json_encode(array_map(fn ($t) => round($t, 2), $times)), $times[2], $times[4], json_encode(array_column($values, 1)), max(array_column($values, 2)));
    }
    $runner = new Process([PHP_BINARY, 'artisan', 'queue:work', 'redis', '--once', '--tries=1', '--timeout=90'], base_path());
    $runner->setTimeout(110);
    Carbon::setTestNow(now()->addSeconds(241));
    foreach ([1, 2] as $hit) {
        $service->forCandidate($user->id);
    }
    verifyBenchmark(Queue::size() === 1, 'Expected one unique refresh');
    Carbon::setTestNow();
    $runner->mustRun();
    verifyBenchmark(Queue::size() === 0 && DB::table('failed_jobs')->count() === 0, 'Worker did not finish');
    $best->forceFill(['moderation_hidden_at' => now()])->save();
    verifyBenchmark(! in_array($best->id, array_column($service->forCandidate($user->id), 'id')), 'Hidden job');
    $best->forceFill(['moderation_hidden_at' => null, 'status' => 'closed'])->save();
    verifyBenchmark(! in_array($best->id, array_column($service->forCandidate($user->id), 'id')), 'Closed job');
    echo "Parity, worker, deduplication and visibility passed\n";
}
