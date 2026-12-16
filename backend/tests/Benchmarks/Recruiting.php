<?php

use App\Http\Controllers\Api\TalentPoolController;
use App\Http\Controllers\Api\TalentResponsesController;
use App\Infrastructure\Persistence\Eloquent\DeadlineReminders;
use App\Infrastructure\Persistence\Eloquent\EloquentInterviewScorecards;
use App\Models\JobListing;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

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

$owner = User::factory()->create(['role' => 'employer']);
$listing = JobListing::factory()->published()->create(['employer_id' => $owner->id, 'application_deadline' => now()->addDays(7)])->id;
$cards = app(EloquentInterviewScorecards::class);
$cards->publish($listing, ['PHP']);
$version = DB::table('interview_rubrics')->value('id');
$request = Request::create('/api/v1/employer/talent');
$request->setUserResolver(fn () => $owner);
$filtered = $request->duplicate(['status' => 'pending', 'page' => 2]);
$queries = [];
DB::listen(function ($query) use (&$queries) {
    $queries[] = [$query->sql, $query->bindings, $query->time];
});
$digits = '(select 0 n union all select 1 union all select 2 union all select 3 union all select 4 union all select 5 union all select 6 union all select 7 union all select 8 union all select 9)';
foreach ([10000, 100000] as $size) {
    $start = DB::table('job_applications')->count();
    $remaining = $size - $start;
    $last = DB::table('users')->max('id');
    DB::statement("insert into users (name,email,password,role) select 'Benchmark',concat('bench',$size,'-',row_number() over(),'@example.test'),'disabled','jobseeker' from $digits a cross join $digits b cross join $digits c cross join $digits d cross join $digits e limit $remaining");
    DB::statement("insert into job_applications(job_listing_id,applicant_id,cover_letter,status,created_at,status_changed_at,source) select ?,id,'Test','shortlisted',now(),now(),'direct' from users where id>?", [$listing, $last]);
    DB::statement('insert into talent_memberships(owner_id,candidate_id,application_id,expires_at,consented_at) select ?,applicant_id,id,now()+interval 60 day,now() from job_applications where applicant_id>?', [$owner->id, $last]);
    DB::statement('insert into talent_invitations(membership_id,listing_id,invited_at,status) select id,?,now(),? from talent_memberships where candidate_id>?', [$listing, 'pending', $last]);
    DB::statement("insert into interviews(job_application_id,employer_id,candidate_id,scheduled_at,duration_minutes,timezone,location,status) select id,?,applicant_id,now(),30,'Asia/Bangkok','Remote','completed' from job_applications where applicant_id>?", [$owner->id, $last]);
    DB::statement('insert into interview_scorecards(interview_id,rubric_id,author_id,answers) select id,?,?,? from interviews where candidate_id>?', [$version, $owner->id, json_encode([['score' => 1]]), $last]);
    foreach (['talent_memberships', 'talent_invitations', 'interview_scorecards'] as $table) {
        verifyBenchmark(DB::table($table)->count() === $size, $table);
    }
    $interview = DB::table('interviews')->min('id');
    foreach (['pool' => fn () => app(TalentPoolController::class)->index($request)->getData(true)['data']['items'], 'inbox' => fn () => app(TalentResponsesController::class)->index($request)->getData(true)['data']['items'], 'filtered' => fn () => app(TalentResponsesController::class)->index($filtered)->getData(true)['data']['items'], 'cards' => fn () => $cards->detail($listing, $interview)['cards']] as $name => $read) {
        $times = [];
        $phases = [];
        for ($run = 0; $run < 3; $run++) {
            $queries = [];
            $begin = hrtime(true);
            verifyBenchmark(count($read()) === ($name === 'cards' ? 1 : 20), $name);
            $times[] = (hrtime(true) - $begin) / 1e6;
            $parts = ['totals'=>0, 'page'=>0, 'other'=>0];
            foreach ($queries as [$sql, , $ms]) {
                $kind = match (true) {
                    str_contains($sql,'membership_end'),str_contains($sql,'count(*) as aggregate') => 'totals',
                    str_contains($sql,'page_rows'),str_contains($sql,'as career_profile')=>'page',
                    default=>'other',
                };
                $parts[$kind]+=$ms;
            }
            foreach($parts as $kind=>$ms){$phases[$kind][]=$ms;}
        }
        sort($times);
        echo "$size $name median=".round($times[1], 2).'ms queries='.count($queries).PHP_EOL;
        foreach ($phases as $kind=>$samples){sort($samples); echo "$kind SQL median=".$samples[1]."ms".PHP_EOL;}
        foreach ($queries as [$sql,$bindings]) {
            $plan = DB::select('EXPLAIN '.$sql, $bindings);
            if (getenv('BENCH_ANALYZE') === '1') {
                foreach (DB::select('EXPLAIN ANALYZE '.$sql, $bindings) as $step) {
                    echo array_values((array) $step)[0].PHP_EOL;
                }
            }
            echo implode(' ', array_map(fn ($p) => $p->table.':'.$p->key.':'.$p->rows, $plan)).PHP_EOL;
        }
    }
}

$member = DB::table('talent_memberships')->orderBy('id')->first();
DB::disconnect();
$children = [];
foreach (['accepted', 'declined'] as $i => $decision) {
    $pid = pcntl_fork();
    verifyBenchmark($pid !== -1, 'fork');
    if ($pid === 0) {
        $candidate = User::findOrFail($member->candidate_id);
        $choice = Request::create('/api/v1/jobseeker/invitations', 'PUT', ['status' => $decision]);
        $choice->setUserResolver(fn () => $candidate);
        touch("/tmp/ready-$i");
        $until = microtime(true) + 10;
        while (! file_exists('/tmp/ready-'.(1 - $i))) {
            verifyBenchmark(microtime(true) < $until, 'worker timeout');
            usleep(1000);
        }
        try {
            app(TalentResponsesController::class)->decide($choice, $member->id, $listing);
            $result = 0;
        } catch (HttpException $error) {
            verifyBenchmark($error->getStatusCode() === 409, 'expected conflict');
            $result = 2;
        }
        verifyBenchmark(DB::transaction(fn () => $cards->score($listing, $interview, $owner->id, $version, [['score' => $i + 2]])), 'score');
        exit($result);
    }
    $children[] = $pid;
}
$outcomes = [];
foreach ($children as $pid) {
    pcntl_waitpid($pid, $status);
    verifyBenchmark(pcntl_wifexited($status), 'worker crash');
    $outcomes[] = pcntl_wexitstatus($status);
}
sort($outcomes);
verifyBenchmark($outcomes === [0, 2], 'one decision wins '.json_encode($outcomes));
$winner = DB::table('talent_invitations')->where('membership_id', $member->id)->value('status');
$choice = $request->duplicate(['status' => $winner]);
$inbox = app(TalentResponsesController::class)->index($choice)->getData(true)['data'];
verifyBenchmark($inbox['counts']['pending'] === 99999 && $inbox['counts'][$winner] === 1 && array_column($inbox['items'], 'member') === [$member->id], 'post-race counts and page');
$detail = $cards->detail($listing, $interview)['cards'];
$scores = array_column(array_map(fn ($r) => $r['answers'][0], [...$detail[0]['revisions'], $detail[0]]), 'score');
sort($scores);
verifyBenchmark(count($detail) === 1 && $scores === [1, 2, 3], 'score revisions');
echo "Concurrent decisions and revisions passed\n";
DB::table('talent_memberships')->where('id', $member->id)->update(['expires_at' => now()->addDays(4)]);
$reminders = app(DeadlineReminders::class);
$time = CarbonImmutable::now('UTC');
verifyBenchmark($reminders->send($time) === 1 && $reminders->send($time) === 0, 'duplicate reminder');
verifyBenchmark(Artisan::call('queue:work', ['--stop-when-empty' => true, '--tries' => 1]) === 0, Artisan::output());
verifyBenchmark(DB::table('failed_jobs')->count() === 0 && DB::table('notifications')->where('notifiable_id', $member->candidate_id)->count() === 1, 'queue delivery');
echo "Redis delivery and duplicate suppression passed\n";
