<?php

use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Cache\Events\CacheHit;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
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
if (($argv[1] ?? null) === 'reader') {
    $rankQueries = 0;
    DB::listen(function ($query) use (&$rankQueries) {
        if (str_contains($query->sql, 'locate(')) {
            $rankQueries++;
        }
    });
    $items = app(JobRecommendations::class)->forCandidate((int) $argv[2]);
    echo json_encode([$rankQueries, array_column($items, 'id')]);
    exit;
}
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
    // Independent exhaustive pass with the original score and tie-break rules for this skills-only fixture.
    $reference = [];
    foreach (JobListing::query()->acceptingApplications()->select(['id', 'title', 'description', 'published_at'])->toBase()->cursor() as $job) {
        $score = mb_stripos($job->title.' '.$job->description, 'Laravel') !== false ? 30 : 0;
        $reference[] = [$score, $job->published_at, $job->id];
        if (count($reference) >= 100) {
            rsort($reference);
            $reference = array_slice($reference, 0, 10);
        }
    }
    rsort($reference);
    verifyBenchmark(array_column(array_slice($reference, 0, 10), 2) === array_column($baseline, 'id'), 'Exhaustive ranking mismatch');
    JobRecommendations::invalidate();
    $readers = [];
    foreach ([1, 2] as $index) {
        $reader = new Process([PHP_BINARY, __FILE__, 'reader', (string) $user->id], base_path());
        $reader->start();
        $readers[] = $reader;
    }
    $ranks = 0;
    foreach ($readers as $reader) {
        verifyBenchmark($reader->wait() === 0, $reader->getErrorOutput());
        [$count,$ids] = json_decode($reader->getOutput(), true, flags: JSON_THROW_ON_ERROR);
        verifyBenchmark($ids === array_column($baseline, 'id'), 'Concurrent reader mismatch');
        $ranks += $count;
    }
    verifyBenchmark($ranks === 1, 'Expected one ranking for simultaneous reads');
    echo "Exhaustive comparison and concurrent readers passed\n";
    unset($baseline);
    foreach ($stats as $mode => $values) {
        $times = array_column($values, 0);
        sort($times);
        printf("%d %s ms=%s median=%.2f p95=%.2f queries=%s peakMiB=%.1f\n", $size, $mode, json_encode(array_map(fn ($t) => round($t, 2), $times)), $times[2], $times[4], json_encode(array_column($values, 1)), max(array_column($values, 2)));
    }
    $runner = new Process([PHP_BINARY, 'artisan', 'queue:work', 'redis', '--once', '--tries=1', '--timeout=90'], base_path());
    $runner->setTimeout(110);
    // Age the entry, not the Bangkok day included in the catalog fingerprint.
    $cacheKey = null;
    Event::listen(CacheHit::class, static function ($event) use (&$cacheKey) {
        if (str_starts_with($event->key, 'recommendations:')) {
            $cacheKey = $event->key;
        }
    });
    $service->forCandidate($user->id);
    verifyBenchmark($cacheKey !== null, 'Shared ranking not found');
    $entry = Cache::get($cacheKey);
    $entry[1] -= 241;
    Cache::put($cacheKey, $entry, 59);
    foreach ([1, 2] as $hit) {
        $service->forCandidate($user->id);
    }
    verifyBenchmark(Queue::size() === 1, 'Expected one unique refresh');

    $runner->mustRun();
    verifyBenchmark(Queue::size() === 0 && DB::table('failed_jobs')->count() === 0, 'Worker did not finish');
    $best->forceFill(['moderation_hidden_at' => now()])->save();
    verifyBenchmark(! in_array($best->id, array_column($service->forCandidate($user->id), 'id')), 'Hidden job');
    $best->forceFill(['moderation_hidden_at' => null, 'status' => 'closed'])->save();
    verifyBenchmark(! in_array($best->id, array_column($service->forCandidate($user->id), 'id')), 'Closed job');
    echo "Parity, worker, deduplication and visibility passed\n";
}
