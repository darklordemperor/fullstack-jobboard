<?php

use App\Infrastructure\Persistence\Eloquent\ActivityCounters;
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
    // The first request of a day also records that the account was used.
    $user = User::factory()->create(['role' => $role, 'last_active_on' => ActivityCounters::today()]);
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

test('applying a workload plan takes the same queries for few and many applications', function () {
    $this->travelTo(now('UTC')->setTime(12, 0));
    $listing = JobListing::factory()->published()->create();
    $owner = $listing->employer;
    addRecruiters($owner, 2);
    $this->actingAs($owner)->putJson('/api/v1/employer/workday/assignment', ['hours' => 1, 'automatic' => false, 'enabled' => true, 'capacities' => [$owner->id => 0]])->assertOk();
    $apply = function (int $count) use ($listing, $owner): int {
        $ids = JobApplication::factory()->for($listing)->count($count)->create()
            ->each(fn ($application) => $application->forceFill(['assigned_recruiter_id' => $owner->id, 'updated_at' => now()->subDay()])->save())->modelKeys();
        $plan = $this->postJson('/api/v1/employer/workday/rebalance', ['excluded' => []])->assertJsonCount($count, 'data.moves')->json('data');
        [$queries] = countQueries(fn () => $this->postJson('/api/v1/employer/workday/rebalance', ['excluded' => [], 'token' => $plan['token']])->assertOk());

        foreach ($plan['moves'] as $move) {
            $this->assertDatabaseHas('job_applications', ['id' => $move['id'], 'assigned_recruiter_id' => $move['target'], 'assigned_by_id' => $owner->id, 'updated_at' => now()]);
            $this->assertDatabaseHas('application_assignments', ['application_id' => $move['id'], 'actor_id' => $owner->id, 'from_id' => $owner->id, 'to_id' => $move['target'], 'reason' => 'rebalance']);
            $this->assertDatabaseHas('recruiting_team_activity', ['subject_id' => $move['id'], 'action' => 'applications.rebalanced.'.$move['target']]);
        }
        expect(DB::table('application_assignments')->whereIn('application_id', $ids)->count())->toBe($count);

        return $queries;
    };

    $few = $apply(2);

    expect($apply(20))->toBe($few);
});
