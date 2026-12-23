<?php

use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Cache\Events\KeyWritten;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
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

function projection(array $rows): array
{
    return array_map(static fn ($row) => [$row['id'], $row['score'], $row['reasons']], $rows);
}
if (($argv[1] ?? null) === 'reader') {
    $writes = 0;
    Event::listen(KeyWritten::class, static function ($event) use (&$writes) {
        if (str_starts_with($event->key, 'recommendations:v3:')) {
            $writes++;
        }
    });
    $barrier = $argv[3];
    Cache::increment($barrier);
    $until = microtime(true) + 20;
    while (Cache::get($barrier) < 2 && microtime(true) < $until) {
        usleep(10000);
    }
    verifyBenchmark((int) Cache::get($barrier) === 2, 'Reader timeout');
    $start = hrtime(true);
    $rows = app(JobRecommendations::class)->forCandidate((int) $argv[2]);
    echo json_encode([$writes, projection($rows), round((hrtime(true) - $start) / 1e6, 2)]);
    exit;
}
verifyBenchmark(DB::select('SHOW TABLES') === [], 'Use a fresh project');
verifyBenchmark(Artisan::call('migrate', ['--force' => true]) === 0, Artisan::output());
$queries = 0;
DB::listen(function () use (&$queries) {
    $queries++;
});
$owner = User::factory()->create(['role' => 'employer']);

$cases = ['thai-wide' => 'งาน', 'thai-rare' => 'บัญชี', 'english-wide' => 'Engineer', 'english-rare' => 'cobalt', 'mixed-wide' => 'งาน API', 'mixed-rare' => 'ระบบ Rust'];
$combined = ($argv[1] ?? '') === 'combined';
if ($combined) {
    $cases = ['thai-rare' => 'บัญชี', 'english-wide' => 'Engineer', 'mixed-wide' => 'งาน API'];
}
$users = [];
foreach ($cases as $key => $term) {
    $user = User::factory()->create(['role' => 'jobseeker']);
    $users[$key] = $user->id;
    if ($combined) {
        DB::table('saved_job_searches')->insert(['user_id' => $user->id, 'name' => 'Combined', 'filters' => json_encode(['location' => 'Bangkok', 'salaryFloor' => 65000, 'salaryCap' => 85000, 'workMode' => 'remote'])]);
    }
    DB::table('career_profiles')->insert(['jobseeker_id' => $user->id, 'details' => json_encode(['skills' => [$term]])]);
}
$row = JobListing::factory()->published()->make(['employer_id' => $owner->id, 'published_at' => now()->subDays(5)])->getAttributes();
$service = app(JobRecommendations::class);
foreach ([10000, 100000] as $size) {
    $batch = [];
    for ($i = JobListing::count(); $i < $size; $i++) {
        $title = ['งาน พัฒนาเว็บ', 'ENGINEER', 'งาน api'][$i % 3];
        if ($i % 20000 < 3) {
            $title = ['บัญชี', 'Cobalt', 'ระบบ RUST'][$i % 3];
        }
        $row['title'] = $title;
        if ($combined) {
            $row['location'] = $i % 4 === 0 ? 'Bangkok' : 'Chiang Mai';
            $row['work_mode'] = $i % 5 === 0 ? 'remote' : 'hybrid';
            $row['salary_minimum'] = $i % 7 === 0 ? 70000 : 30000;
            $row['salary_maximum'] = $row['salary_minimum'] + 10000;
        }
        $row['description'] = str_repeat(['พัฒนา ', 'general ', 'ทีม Dev '][$i % 3], 18);
        $batch[] = $row;
        if (count($batch) === 250) {
            DB::table('job_listings')->insert($batch);
            $batch = [];
        }
    }
    $reference = array_fill_keys(array_keys($cases), []);
    // All publication times tie, so a full descending ID scan gives the tie order.
    $count = 0;
    foreach (JobListing::query()->acceptingApplications()->select(['id', 'title', 'description', 'salary_minimum', 'salary_maximum', 'location', 'work_mode'])->orderByDesc('id')->toBase()->cursor() as $job) {
        $count++;
        foreach ($cases as $key => $term) {
            $hit = mb_stripos($job->title.' '.$job->description, $term) !== false;
            if ($combined) {
                $points = [];
                if ($hit) {
                    $points['skills'] = 30;
                }
                if ($job->salary_maximum >= 65000 && $job->salary_minimum <= 85000) {
                    $points['salary'] = 15;
                }
                if ($job->location === 'Bangkok') {
                    $points['location'] = 15;
                }
                if ($job->work_mode === 'remote') {
                    $points['mode'] = 10;
                }
                $score = array_sum($points);
                // ID order is descending. Later equal scores never displace an earlier row.
                if (count($reference[$key]) < 10 || $score > $reference[$key][9][1]) {
                    $reference[$key][] = [$job->id, $score, array_keys($points)];
                    usort($reference[$key], fn ($a, $b) => [$b[1], $b[0]] <=> [$a[1], $a[0]]);
                    if (count($reference[$key]) > 10) {
                        array_pop($reference[$key]);
                    }
                }

                continue;
            }
            if (($hit && count($reference[$key]) < 20) || count($reference[$key]) < 10) {
                $reference[$key][] = [$job->id, $hit ? 30 : 0, $hit ? ['skills'] : []];
            }
        }
    }
    verifyBenchmark($count === $size, 'Eligibility count');
    foreach ($reference as $key => $all) {
        usort($all, fn ($a, $b) => [$b[1], $b[0]] <=> [$a[1], $a[0]]);
        $reference[$key] = array_slice($all, 0, 10);
    }
    unset($all);
    foreach ($users as $key => $user) {
        $expected = $reference[$key];

        unset($reference[$key]);
        $metrics = [];
        foreach (['cold', 'warm'] as $mode) {
            $times = [];
            $peak = 0;
            foreach (range(1, 5) as $sample) {
                $queries = 0;
                memory_reset_peak_usage();
                $before = hrtime(true);
                $rows = $service->forCandidate($user, $mode === 'cold');
                $times[] = (hrtime(true) - $before) / 1e6;
                $peak = max($peak, memory_get_peak_usage(false));
                verifyBenchmark(projection($rows) === $expected, "Ranking mismatch $key");
            }
            sort($times);
            $metrics[] = sprintf('%s %.2f %.2f %.1f %d', $mode, $times[2], $times[4], $peak / 1048576, $queries);
        }
        $previous = Cache::get('ranking:catalog');
        JobRecommendations::invalidate();
        verifyBenchmark(Cache::get('ranking:catalog') !== $previous, 'Invalidation did not change the ranking key');
        $barrier = 'ready:'.bin2hex(random_bytes(10));
        Cache::put($barrier, 0, 60);
        $readers = [];
        foreach ([1, 2] as $n) {
            $process = new Process([PHP_BINARY, __FILE__, 'reader', (string) $user, $barrier], base_path());
            $process->start();
            $readers[] = $process;
        }
        $writes = 0;
        $pair = [];
        foreach ($readers as $reader) {
            verifyBenchmark($reader->wait() === 0, $reader->getErrorOutput().$reader->getOutput());
            [$n,$items,$ms] = json_decode($reader->getOutput(), true, flags: JSON_THROW_ON_ERROR);
            verifyBenchmark($items === $expected, 'Concurrent mismatch');
            $writes += $n;
            $pair[] = $ms;
        }
        verifyBenchmark($writes === 1, 'Duplicate cache computation');
        echo "$size $key ".implode(' ', $metrics).' pair '.implode('/', $pair)." parity OK\n";
    }
}
