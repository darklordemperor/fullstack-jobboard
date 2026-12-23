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

$owners = User::factory()->count(2)->create(['role' => 'employer']);
$recruiters = User::factory()->count(4)->create(['role' => 'employer']);
$ids = [];
foreach ($owners as $i => $owner) {
    foreach (range(0, 1) as $j) {
        $id = $recruiters[2 * $i + $j]->id;
        DB::table('recruiting_team_members')->insert(['owner_id' => $owner->id, 'member_id' => $id, 'invited_email' => $recruiters[2 * $i + $j]->email, 'manage_applications' => true, 'manage_listings' => false, 'status' => 'active']);
        $ids[] = JobListing::factory()->published()->create(['employer_id' => $owner->id, 'title' => "Role $i-$j"])->id;
    }
}
$day = CarbonImmutable::parse('2026-11-20', 'Asia/Bangkok');
$queries = [];
DB::listen(function ($query) use (&$queries) {
    $queries[] = [$query->sql, $query->bindings];
});
$report = app(RecruitmentAnalytics::class);
$digits = '(select 0 n union all select 1 union all select 2 union all select 3 union all select 4 union all select 5 union all select 6 union all select 7 union all select 8 union all select 9)';
foreach ([10000, 100000] as $size) {
    $start = DB::table('job_applications')->count();
    $remaining = $size - $start;
    $last = DB::table('users')->max('id');
    DB::statement("insert into users (name,email,password,role) select 'Benchmark',concat('bench',$size,'-',row_number() over(),'@example.test'),'disabled','jobseeker' from $digits a cross join $digits b cross join $digits c cross join $digits d cross join $digits e limit $remaining");
    $listingIds = implode(',', $ids);
    $members = implode(',', $recruiters->pluck('id')->all());
    DB::statement("insert into job_applications(job_listing_id,applicant_id,assigned_recruiter_id,cover_letter,status,created_at,status_changed_at,source)
select elt(1+mod(n,4),$listingIds),id,elt(1+2*floor(mod(n,4)/2)+mod(floor(n/4),2),$members),n,
case mod(floor(n/8),5) when 0 then 'hired' when 1 then 'rejected' when 2 then 'shortlisted' when 3 then 'reviewing' else 'submitted' end,
?, ?,if(mod(floor(n/40),2)=0,'search','direct') from (select id,$start+row_number() over(order by id)-1 as n from users where id>?) u", [$day->utc(), $day->addDay()->utc(), $last]);
    DB::statement("insert into interviews(job_application_id,employer_id,candidate_id,scheduled_at,duration_minutes,timezone,location,status)
select a.id,j.employer_id,a.applicant_id,?,30,'Asia/Bangkok','Remote','completed' from job_applications a join job_listings j on a.job_listing_id=j.id where a.applicant_id>? and a.status in ('hired','rejected','shortlisted')", [$day->addHours(2)->utc(), $last]);
    DB::statement("insert into job_offers(job_application_id,offer_key,terms,status,sent_at,resolved_at)
select id,md5(id),'Synthetic',if(status='hired','accepted','declined'),?,? from job_applications where applicant_id>? and status in ('hired','rejected')", [$day->addHours(4)->utc(), $day->addHours(6)->utc(), $last]);
    foreach ([0, 1] as $i) {
        $times = [];
        $peak = 0;
        foreach (range(1, 10) as $sample) {
            $queries = [];
            memory_reset_peak_usage();
            $before = hrtime(true);
            $both = $report->compare($owners[$i]->id, $day, $day, ['page' => 2]);
            $times[] = (hrtime(true) - $before) / 1e6;
            $peak = max($peak, memory_get_peak_usage(true));
            $p = $both['current'];
            $count = $size / 2;
            verifyBenchmark($p['applications'] === $count && $p['hires'] === $count / 5 && $p['interviewed'] === $count * 3 / 5 && $p['offers'] === $count * 2 / 5 && $p['accepted'] === $count / 5 && $p['daysToHire'] == 1 && $both['previous']['applications'] === 0, 'Metric mismatch');
            verifyBenchmark(count($p['items']) === 20 && count(array_filter($p['items'], fn ($item) => str_starts_with($item->title, "Role $i-"))) === 20, 'Detail isolation');
            foreach (['sources', 'recruiters'] as $key) {
                verifyBenchmark(array_column($p[$key], 'applications') === [$count / 2, $count / 2], 'Breakdown mismatch');
            }
            verifyBenchmark(array_sum(array_column($p['stages'], 'count')) === $count * 3 / 5, 'Stage mismatch');
        }
        $queryCount = count($queries);
        sort($times);
        $plans = [];
        foreach (array_slice($queries, 0, 2) as [$sql,$bindings]) {
            $plans[] = DB::select('EXPLAIN '.$sql, $bindings);
        }
        $listing = $report->compare($owners[$i]->id, $day, $day, ['listing' => $ids[$i * 2], 'source' => 'search']);
        verifyBenchmark($listing['current']['applications'] === $count / 4, 'Filtered total mismatch');
        $lastPage = $report->compare($owners[$i]->id, $day, $day, ['page' => $p['lastPage']]);
        verifyBenchmark(count($lastPage['current']['items']) === 20 && $lastPage['current']['items'][19]->id !== $p['items'][19]->id, 'Pagination mismatch');
        echo 'ANALYTICS '.json_encode(['size' => $size, 'workspace' => $i, 'median' => round(($times[4] + $times[5]) / 2, 2), 'p95' => round($times[9], 2), 'queries' => $queryCount, 'peakMiB' => $peak / 1048576, 'plans' => $plans, 'report' => $both, 'filtered' => $listing, 'listing' => $ids[$i * 2]], JSON_THROW_ON_ERROR)."\n";
    }
}
