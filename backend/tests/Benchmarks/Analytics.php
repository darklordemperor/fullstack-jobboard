<?php

use App\Infrastructure\Persistence\Eloquent\RecruitmentAnalytics;
use App\Models\JobListing;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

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

$listing = JobListing::factory()->published()->create(['employer_id' => $owner->id]);
$report = app(RecruitmentAnalytics::class);
$day = CarbonImmutable::now('Asia/Bangkok')->startOfDay();
DB::statement('CREATE TEMPORARY TABLE digits (n int primary key)');
DB::statement('INSERT INTO digits VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9)');
foreach ([10000, 100000] as $size) {
    $remaining = $size - DB::table('job_applications')->count();
    $last = DB::table('users')->max('id');
    $digits = '(select 0 n union all select 1 union all select 2 union all select 3 union all select 4 union all select 5 union all select 6 union all select 7 union all select 8 union all select 9)';
    DB::statement("insert into users (name,email,password,role) select 'Benchmark',concat('bench',$size,'-',row_number() over(),'@example.test'),'disabled','jobseeker' from digits a cross join $digits b cross join $digits c cross join $digits d cross join $digits e limit $remaining");
    DB::statement("insert into job_applications(job_listing_id,applicant_id,cover_letter,status,created_at,source) select ?,id,'benchmark',if(id%10=0,'hired','submitted'),?,if(id%2=0,'search','direct') from users where id>?", [$listing->id, $day->utc(), $last]);
    foreach ([1, 2, 3] as $run) {
        $queries = 0;
        $start = hrtime(true);
        $p = $report->compare($owner->id, $day, $day, ['listing' => $listing->id, 'page' => 2])['current'];
        $ms = (hrtime(true) - $start) / 1e6;
        verifyBenchmark($p['applications'] === $size && $p['hires'] === $size / 10 && count($p['items']) === 20 && array_sum(array_column($p['sources'], 'applications')) === $size, 'Cohort mismatch');
        printf("%d run%d %.2fms %d queries\n", $size, $run, $ms, $queries);
    }
    $plan = DB::select('explain select id from job_applications where job_listing_id=? and created_at>=? and created_at<? order by created_at,id limit 20', [$listing->id, $day->utc(), $day->addDay()->utc()]);
    echo json_encode($plan)."\n";
}
