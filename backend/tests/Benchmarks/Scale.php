<?php

use App\Http\Controllers\Api\TalentPoolController;
use App\Http\Controllers\Api\TalentResponsesController;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

require __DIR__.'/BenchmarkBoot.php';
require __DIR__.'/Timings.php';

function seedPostgres(int $last, int $owner, int $job, int $limit, bool $mixed): void
{
    DB::statement("insert into users(name,email,password,role)
        select case when n%20=0 then 'Specialist' else 'Benchmark' end,
        concat('bench',?::bigint+n,'@example.test'),'disabled','jobseeker' from generate_series(1,?::int) n", [$last, $limit]);
    DB::statement("insert into job_applications(job_listing_id,applicant_id,cover_letter,status,created_at,status_changed_at,source)
        select ?,id,'Test','shortlisted',case when ?::boolean and id%4=0 then now() else now()-interval '30 days' end,
        now(),'direct' from users where id>?", [$job, $mixed, $last]);
    DB::statement("insert into talent_memberships(owner_id,candidate_id,application_id,expires_at,consented_at)
        select ?,applicant_id,id,now()+interval '60 days',now() from job_applications where applicant_id>?", [$owner, $last]);
    DB::statement("insert into talent_invitations(membership_id,listing_id,invited_at,status)
        select id,?,case when ?::boolean then now()-(candidate_id%18)*interval '1 day' else now() end,
        case when ?::boolean then (array['pending','accepted','declined','cancelled','pending'])[1+candidate_id%5] else 'pending' end
        from talent_memberships where candidate_id>?", [$job, $mixed, $mixed, $last]);
}

function seedWorkspace(string $name, int $size, bool $mixed): void
{
    $owner = User::factory()->create(['role' => 'employer', 'email' => $name.'@example.test']);
    $job = JobListing::factory()->published()->create(['employer_id' => $owner->id, 'application_deadline' => now()->addWeek()]);
    $digits = '(select 0 n union all select 1 union all select 2 union all select 3 union all select 4 union all select 5 union all select 6 union all select 7 union all select 8 union all select 9)';
    for ($offset = 0; $offset < $size; $offset += 10000) {
        if ($offset % 100000 === 0) {
            echo "$name offset $offset".PHP_EOL;
        }
        $last = DB::table('users')->max('id');
        $limit = min(10000, $size - $offset);
        DB::transaction(function () use ($last, $owner, $job, $limit, $mixed, $digits) {
            if (DB::getDriverName() === 'pgsql') {
                seedPostgres($last, $owner->id, $job->id, $limit, $mixed);

                return;
            }
            DB::statement("insert into users(name,email,password,role) select if(n%20=0,'Specialist','Benchmark'),concat('bench',?+n,'@example.test'),'disabled','jobseeker' from (select row_number() over() n from $digits a cross join $digits b cross join $digits c cross join $digits d limit $limit) z", [$last]);
            DB::statement("insert into job_applications(job_listing_id,applicant_id,cover_letter,status,created_at,status_changed_at,source) select ?,id,'Test','shortlisted',if(? and id%4=0,now(),now()-interval 30 day),now(),'direct' from users where id>?", [$job->id, $mixed, $last]);
            DB::statement('insert into talent_memberships(owner_id,candidate_id,application_id,expires_at,consented_at) select ?,applicant_id,id,now()+interval 60 day,now() from job_applications where applicant_id>?', [$owner->id, $last]);
            DB::statement("insert into talent_invitations(membership_id,listing_id,invited_at,status) select id,?,if(?,now()-interval (candidate_id%18) day,now()),if(?,elt(1+candidate_id%5,'pending','accepted','declined','cancelled','pending'),'pending') from talent_memberships where candidate_id>?", [$job->id, $mixed, $mixed, $last]);
        });
    }
    echo "seeded $name $size".PHP_EOL;
}

$large = (int) (getenv('BENCH_SIZE') ?: 100000);
verifyBenchmark(in_array($large, [100000, 1000000], true), 'Use 100k or 1M');
if (getenv('BENCH_SEED') === '1') {
    verifyBenchmark(DB::connection()->getSchemaBuilder()->getTables() === [], 'Use an empty project');
    verifyBenchmark(Artisan::call('migrate', ['--force' => true]) === 0, Artisan::output());
    seedWorkspace('large', $large, false);
    seedWorkspace('mixed', 10000, true);
    seedWorkspace('small', 1000, true);
    if (DB::getDriverName() === 'pgsql') {
        DB::statement('ANALYZE');
    }
    if (getenv('BENCH_SEED_ONLY') === '1') {
        return;
    }
}
foreach (['large' => $large, 'mixed' => 10000, 'small' => 1000] as $name => $size) {
    $owner = User::whereEmail($name.'@example.test')->firstOrFail();
    $request = Request::create('/api/v1/employer/talent/invitations');
    $request->setUserResolver(fn () => $owner);
    measureReads($size, 'pool', fn () => app(TalentPoolController::class)->index($request)->getData(true)['data']['items']);
    foreach (['inbox' => [], 'filtered' => ['status' => 'pending', 'page' => 2], 'search' => ['name' => 'Specialist']] as $case => $filters) {
        if ($case === 'search' && $name !== 'mixed') {
            continue;
        }
        $query = $request->duplicate($filters);
        measureReads($size, $case, function () use ($query, $size, $case) {
            $data = app(TalentResponsesController::class)->index($query)->getData(true)['data'];
            verifyBenchmark(array_sum($data['counts']) === ($case === 'search' ? $size / 20 : $size), 'workspace count');

            return $data['items'];
        });
    }
}
