<?php

use App\Application\JobListings\Contracts\SavedJobSearchDigestNotifier;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Exceptions;
use Laravel\Sanctum\Sanctum;

test('candidates can save, reopen, pause and delete only their own searches', function () {
    $route = '/api/v1/jobseeker/saved-searches';
    $filters = ['keyword' => 'data & ops', 'location' => 'Remote', 'employmentTypes' => ['remote', 'contract'], 'salaryCap' => 0, 'postedWithinDays' => 7, 'sort' => 'relevance'];
    $this->getJson($route)->assertUnauthorized();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->postJson($route, ['name' => 'Data', 'filters' => $filters])->assertForbidden();

    $candidate = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($candidate);
    $this->postJson($route, ['name' => 'Invalid', 'filters' => ['savedOnly' => true]])
        ->assertJsonValidationErrors('filters');
    $this->postJson($route, ['name' => 'Invalid type', 'filters' => ['employmentTypes' => ['invalid']]])
        ->assertJsonValidationErrors('filters.employmentTypes.0');
    $saved = $this->postJson($route, ['name' => 'Data roles', 'filters' => $filters])->assertCreated()
        ->assertJsonPath('data.digestEnabled', false)
        ->assertJsonPath('data.filters.salaryCap', 0)
        ->assertJsonPath('data.filters.employmentTypes', ['remote', 'contract'])
        ->assertJsonPath('data.filters.postedWithinDays', 7)
        ->json('data');
    expect($saved['url'])->toContain('keyword=data%20%26%20ops', 'employmentType=remote&employmentType=contract', 'postedWithinDays=7', 'sort=relevance');

    $path = "{$route}/{$saved['id']}";
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson($route)->assertOk()->assertJsonPath('data.items', []);
    $this->patchJson($path, ['digestEnabled' => true])->assertNotFound();
    $this->deleteJson($path)->assertNotFound();

    Sanctum::actingAs($candidate);
    $this->getJson($route)->assertOk()->assertJsonPath('data.items.0.id', $saved['id']);
    $this->patchJson($path, ['digestEnabled' => true])->assertOk()->assertJsonPath('data.digestEnabled', true);
    $this->patchJson($path, ['digestEnabled' => false])->assertOk()->assertJsonPath('data.digestEnabled', false);
    $this->deleteJson($path)->assertOk();
    $this->getJson($route)->assertOk()->assertJsonPath('data.items', []);
    $this->postJson($route, ['name' => 'All jobs', 'filters' => []])->assertCreated();
});

test('digests use catalog filters and visibility and send each match once across runs', function () {
    $start = Carbon::parse('2026-09-04T00:00:00Z');
    $this->travelTo($start);
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $route = '/api/v1/jobseeker/saved-searches';
    Sanctum::actingAs($candidate);
    $searchId = $this->postJson($route, [
        'name' => 'Platform search',
        'filters' => ['keyword' => 'Platform_100%', 'location' => 'Remote', 'employmentTypes' => ['remote'], 'salaryCap' => 70000, 'salaryFloor' => 65000, 'category' => 'Engineering', 'postedWithinDays' => 7, 'sort' => 'relevance'],
        'digestEnabled' => true,
    ])->assertCreated()->json('data.id');
    $this->postJson($route, ['name' => 'Paused search', 'filters' => [], 'digestEnabled' => false])->assertCreated();
    $suspendedCandidate = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($suspendedCandidate);
    $this->postJson($route, ['name' => 'Suspended candidate search', 'filters' => [], 'digestEnabled' => true])->assertCreated();
    $suspendedCandidate->update(['suspended_at' => $start]);
    Sanctum::actingAs($candidate);

    $attributes = [
        'title' => 'Platform_100% Engineer',
        'location' => 'Remote',
        'category' => 'Engineering',
        'employment_type' => 'remote',
        'salary_minimum' => 60000,
        'salary_maximum' => 90000,
        'published_at' => $start->copy()->addMinutes(30),
    ];
    $published = JobListing::factory()->published();
    $match = $published->create($attributes);
    $published->create(array_replace($attributes, ['title' => 'Platform_100% SRE']));
    $published->create(array_replace($attributes, ['published_at' => $start->copy()->subDay()]));
    $published->create(array_replace($attributes, ['title' => 'PlatformX100Y Engineer']));
    $published->create(array_replace($attributes, ['location' => 'Bangkok']));
    $published->create(array_replace($attributes, ['employment_type' => 'full_time']));
    $published->create(array_replace($attributes, ['category' => 'Marketing']));
    $published->create(array_replace($attributes, ['salary_minimum' => 80000]));
    $belowFloor = $published->create(array_replace($attributes, ['salary_maximum' => 64999]));
    $published->create(array_replace($attributes, ['moderation_hidden_at' => $start->copy()->addMinutes(35)]));
    $suspendedEmployer = User::factory()->create(['role' => 'employer', 'suspended_at' => $start]);
    $published->for($suspendedEmployer, 'employer')->create($attributes);
    JobListing::factory()->closed()->create($attributes);

    $this->travelTo($start->copy()->addHour());
    $this->getJson('/api/v1/job-listings?salaryFloor=65000')->assertOk()
        ->assertJsonFragment(['id' => $match->id])->assertJsonMissing(['id' => $belowFloor->id]);
    $this->artisan('jobs:saved-search-digests')->expectsOutput('Saved search digests sent 1, failed 0.')->assertSuccessful();
    $this->getJson('/api/v1/notifications')->assertOk()
        ->assertJsonPath('data.items.0.type', 'saved_job_search_digest')
        ->assertJsonPath('data.items.0.title', '2 new jobs for Platform search')
        ->assertJsonPath('data.items.0.url', "/jobseeker/browse?savedSearch={$searchId}&keyword=Platform_100%25&location=Remote&salaryCap=70000&salaryFloor=65000&category=Engineering&sort=relevance&postedWithinDays=7&employmentType=remote");
    $this->assertDatabaseCount('notifications', 1);
    $this->assertDatabaseCount('saved_job_search_deliveries', 2);
    $this->assertDatabaseHas('saved_job_search_deliveries', ['job_listing_id' => $match->id, 'saved_job_search_id' => $searchId]);

    $published->create(array_replace($attributes, ['published_at' => $start->copy()->addHours(2)]));
    $this->travelTo($start->copy()->addHours(3));
    $this->artisan('jobs:saved-search-digests')->expectsOutput('Saved search digests sent 0, failed 0.')->assertSuccessful();
    $this->travelTo($start->copy()->addDay()->addHour());
    $this->artisan('jobs:saved-search-digests')->expectsOutput('Saved search digests sent 1, failed 0.')->assertSuccessful();
    $this->assertDatabaseCount('saved_job_search_deliveries', 3);
    $this->assertDatabaseCount('notifications', 2);

    $this->patchJson("{$route}/{$searchId}", ['digestEnabled' => false])->assertOk();
    $published->create(array_replace($attributes, ['published_at' => $start->copy()->addDay()->addHours(2)]));
    $this->travelTo($start->copy()->addDays(2));
    $this->artisan('jobs:saved-search-digests')->expectsOutput('Saved search digests sent 0, failed 0.')->assertSuccessful();
    $this->patchJson("{$route}/{$searchId}", ['digestEnabled' => true])->assertOk();
    $published->create(array_replace($attributes, ['published_at' => $start->copy()->addDays(2)->addMinutes(30)]));
    $this->travelTo($start->copy()->addDays(2)->addHour());
    $this->artisan('jobs:saved-search-digests')->expectsOutput('Saved search digests sent 1, failed 0.')->assertSuccessful();
    $this->assertDatabaseCount('saved_job_search_deliveries', 4);
});

test('a failed notification rolls back claimed listings and can be rerun', function () {
    $start = Carbon::parse('2026-09-04T00:00:00Z');
    $this->travelTo($start);
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->postJson('/api/v1/jobseeker/saved-searches', ['name' => 'All jobs', 'filters' => [], 'digestEnabled' => true])
        ->assertCreated();
    JobListing::factory()->published()->create(['published_at' => $start->copy()->addMinutes(30)]);
    $this->travelTo($start->copy()->addHour());
    Exceptions::fake();
    $mock = Mockery::mock(SavedJobSearchDigestNotifier::class);
    $mock->shouldReceive('notify')->once()->andThrow(new RuntimeException('Database channel unavailable.'));
    $this->instance(SavedJobSearchDigestNotifier::class, $mock);

    $this->artisan('jobs:saved-search-digests')->expectsOutput('Saved search digests sent 0, failed 1.')->assertFailed();
    $this->assertDatabaseCount('saved_job_search_deliveries', 0);
    $this->assertDatabaseCount('notifications', 0);
    $this->assertDatabaseHas('scheduled_task_runs', [
        'command' => 'jobs:saved-search-digests', 'status' => 'failed', 'processed' => 0, 'failed' => 1,
    ]);

    $this->app->forgetInstance(SavedJobSearchDigestNotifier::class);
    $this->artisan('jobs:saved-search-digests')->expectsOutput('Saved search digests sent 1, failed 0.')->assertSuccessful();
    $this->artisan('jobs:saved-search-digests')->expectsOutput('Saved search digests sent 0, failed 0.')->assertSuccessful();
    $this->assertDatabaseCount('saved_job_search_deliveries', 1);
    $this->assertDatabaseCount('notifications', 1);

    Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    $this->getJson('/api/v1/admin/operations')->assertOk()
        ->assertJsonPath('data.tasks.0.runs.0.status', 'succeeded')
        ->assertJsonPath('data.tasks.0.runs.0.processed', 0)
        ->assertJsonPath('data.tasks.0.runs.1.processed', 1)
        ->assertJsonPath('data.tasks.0.runs.2.status', 'failed');
});
