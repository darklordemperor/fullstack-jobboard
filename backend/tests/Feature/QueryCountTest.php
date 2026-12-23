<?php

use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;

function addRecruiters(User $owner, int $count): void
{
    foreach (User::factory()->count($count)->create(['role' => 'employer']) as $recruiter) {
        DB::table('recruiting_team_members')->insert([
            'owner_id' => $owner->id, 'member_id' => $recruiter->id, 'invited_email' => $recruiter->email, 'status' => 'active',
            'manage_listings' => true, 'manage_applications' => true, 'created_at' => now(), 'updated_at' => now(),
        ]);
        DB::table('recruiter_availability')->insert(['user_id' => $recruiter->id, 'rules' => json_encode([
            'timezone' => 'UTC', 'weekdays' => [1, 2, 3, 4, 5, 6, 7], 'daysOff' => [], 'opensAt' => '00:00', 'closesAt' => '23:59', 'bufferMinutes' => 15,
        ])]);
        JobApplication::factory()->for(JobListing::factory()->published()->for($owner, 'employer'), 'jobListing')
            ->create()->forceFill(['assigned_recruiter_id' => $recruiter->id])->save();
    }
}

/** @return array{int, TestResponse} */
function countQueries(Closure $request): array
{
    Cache::flush();
    DB::flushQueryLog();
    DB::enableQueryLog();
    $response = $request();
    $count = count(DB::getQueryLog());
    DB::disableQueryLog();

    return [$count, $response];
}

test('lazy loading is blocked outside production', function () {
    expect(Model::preventsLazyLoading())->toBeTrue();
});

test('the query count of a list does not grow with its rows', function (string $role, string $method, string $uri, Closure $add) {
    $this->travelTo(now('UTC')->setTime(12, 0));
    $user = User::factory()->create(['role' => $role]);
    $listing = JobListing::factory()->published()->for($role === 'employer' ? $user : User::factory()->create(['role' => 'employer']), 'employer')->create();
    $this->actingAs($user);
    $request = fn (): TestResponse => $this->json($method, '/api/v1/'.str_replace('{listing}', (string) $listing->id, $uri), $method === 'POST' ? ['excluded' => []] : [])->assertOk();

    $add($user, $listing, 2);
    [$few, $small] = countQueries($request);
    $add($user, $listing, 6);
    [$many, $large] = countQueries($request);

    expect(strlen($large->getContent()))->toBeGreaterThan(strlen($small->getContent()))
        ->and($many)->toBe($few);
})->with([
    'public listings' => ['jobseeker', 'GET', 'job-listings', fn ($user, $listing, $n) => JobListing::factory()->published()->count($n)->create()],
    'employer listings' => ['employer', 'GET', 'employer/job-listings', fn ($user, $listing, $n) => JobListing::factory()->published()->for($user, 'employer')->count($n)->create()],
    'applicants' => ['employer', 'GET', 'employer/job-listings/{listing}/applications', fn ($user, $listing, $n) => JobApplication::factory()->for($listing)->count($n)->create()],
    'candidate applications' => ['jobseeker', 'GET', 'jobseeker/applications', fn ($user, $listing, $n) => JobApplication::factory()->for($user, 'applicant')->count($n)->create()],
    'saved jobs' => ['jobseeker', 'GET', 'jobseeker/saved-jobs', fn ($user, $listing, $n) => JobListing::factory()->published()->count($n)->create()
        ->each(fn ($job) => DB::table('saved_job_listings')->insert(['user_id' => $user->id, 'job_listing_id' => $job->id, 'created_at' => now(), 'updated_at' => now()]))],
    'employer interviews' => ['employer', 'GET', 'employer/interviews', fn ($user, $listing, $n) => JobApplication::factory()->for($listing)->count($n)->create()
        ->each(fn ($application) => Interview::factory()->create(['job_application_id' => $application->id]))],
    'candidate interviews' => ['jobseeker', 'GET', 'jobseeker/interviews', fn ($user, $listing, $n) => JobApplication::factory()->for($user, 'applicant')->count($n)->create()
        ->each(fn ($application) => Interview::factory()->create(['job_application_id' => $application->id]))],
    'message inbox' => ['employer', 'GET', 'job-applications/inbox', fn ($user, $listing, $n) => JobApplication::factory()->for($listing)->count($n)->create()
        ->each(fn ($application) => DB::table('application_messages')->insert(['job_application_id' => $application->id, 'author_id' => $application->applicant_id, 'author_name' => 'Candidate',
            'author_role' => 'jobseeker', 'client_key' => fake()->uuid(), 'body' => 'Hello', 'created_at' => now()]))],
    'talent pool' => ['employer', 'GET', 'employer/talent', fn ($user, $listing, $n) => JobApplication::factory()->for($listing)->count($n)->create()
        ->each(fn ($application) => DB::table('talent_memberships')->insert(['candidate_id' => $application->applicant_id, 'owner_id' => $user->id, 'application_id' => $application->id, 'expires_at' => now()->addDay()]))],
    'admin users' => ['admin', 'GET', 'admin/users', fn ($user, $listing, $n) => User::factory()->count($n)->create(['role' => 'jobseeker'])],
    'recruiter workday' => ['employer', 'GET', 'employer/workday', fn ($user, $listing, $n) => addRecruiters($user, $n)],
    'workload preview' => ['employer', 'POST', 'employer/workday/rebalance', fn ($user, $listing, $n) => addRecruiters($user, $n)],
]);
