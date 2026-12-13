<?php

use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

function validJobListingPayload(array $overrides = []): array
{
    return array_merge([
        'title' => 'Senior Backend Engineer',
        'description' => str_repeat('Build reliable payment services and mentor the engineering team. ', 2),
        'location' => 'Remote',
        'employmentType' => EmploymentType::Remote->value,
        'category' => 'IT',
        'salaryMinimum' => 90000,
        'salaryMaximum' => 150000,
    ], $overrides);
}

test('relevance ranks literal title matches before category matches within the publication window', function () {
    $jobs = JobListing::factory()->published();
    $exact = $jobs->create(['title' => 'Platform_100%', 'published_at' => now()->subDays(6)]);
    $prefix = $jobs->create(['title' => 'Platform_100% engineer', 'published_at' => now()->subDays(5)]);
    $contains = $jobs->create(['title' => 'Senior Platform_100% engineer', 'published_at' => now()->subDays(4)]);
    $category = $jobs->create(['title' => 'Engineer', 'category' => 'Platform_100%', 'published_at' => now()->subDays(2)]);
    $jobs->create(['title' => 'Platform_100%', 'published_at' => now()->subDays(8)]);
    $jobs->create(['title' => 'PlatformA100B', 'published_at' => now()->subDay()]);
    $url = '/api/v1/job-listings?'.http_build_query(['keyword' => 'Platform_100%', 'sort' => 'relevance', 'postedWithinDays' => 7]);

    $response = $this->getJson($url)->assertOk()->assertJsonPath('data.pagination.total', 4);
    expect(array_column($response->json('data.items'), 'id'))->toBe([$exact->id, $prefix->id, $contains->id, $category->id]);
    $this->getJson('/api/v1/job-listings?postedWithinDays=8')->assertJsonValidationErrors('postedWithinDays');
});

test('public relevance search matches Thai and English terms across listing fields', function () {
    $jobs = JobListing::factory()->published();
    $exact = $jobs->create(['title' => 'นักพัฒนา React', 'published_at' => now()->subDays(2)]);
    $title = $jobs->create(['title' => 'React สำหรับนักพัฒนา', 'published_at' => now()->subDay()]);
    $category = $jobs->create(['title' => 'นักพัฒนาเว็บ', 'category' => 'React']);
    $jobs->create(['title' => 'React Developer']);
    $jobs->create(['title' => 'นักพัฒนาเว็บ', 'category' => 'PHP']);

    $url = '/api/v1/job-listings?'.http_build_query(['keyword' => 'นักพัฒนา React', 'sort' => 'relevance']);
    $response = $this->getJson($url)->assertOk()->assertJsonPath('data.pagination.total', 3);

    expect(array_column($response->json('data.items'), 'id'))->toBe([$exact->id, $title->id, $category->id]);
});

test('employers can reuse their templates without inheriting a deadline or publishing the draft', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    $other = User::factory()->create(['role' => 'employer']);
    $base = '/api/v1/employer/job-listings';
    $payload = validJobListingPayload(['applicationDeadline' => now('Asia/Bangkok')->addDays(2)->toDateString()]);
    Sanctum::actingAs($owner);
    $id = $this->postJson($base, $payload)->assertCreated()->json('data.id');
    $this->putJson("{$base}/{$id}/template", ['name' => 'Backend roles'])->assertOk();
    $template = $this->getJson("{$base}/templates")->assertOk()->assertJsonPath('data.items.0.name', 'Backend roles')->json('data.items.0.id');
    $draft = $this->getJson("{$base}/templates/{$template}")->assertOk()->assertJsonPath('data.applicationDeadline', null)->json('data');
    $this->postJson($base, array_replace($draft, ['title' => 'Platform Engineer']))->assertCreated()
        ->assertJsonPath('data.title', 'Platform Engineer')->assertJsonPath('data.status', 'draft');

    Sanctum::actingAs($other);
    $this->getJson("{$base}/templates")->assertOk()->assertJsonPath('data.items', []);
    $this->getJson("{$base}/templates/{$template}")->assertNotFound();
    $this->putJson("{$base}/{$id}/template", ['name' => 'Copied'])->assertNotFound();
});

test('applications close at midnight in Thailand and an employer can extend an open deadline', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-05 16:59:59', 'UTC'));
    $employer = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($employer);
    $owned = '/api/v1/employer/job-listings';
    $catalog = '/api/v1/job-listings';
    $payload = validJobListingPayload(['applicationDeadline' => '2026-12-05']);
    $this->postJson($owned, array_replace($payload, ['applicationDeadline' => '2026-12-04']))
        ->assertJsonValidationErrors('applicationDeadline');

    $expiring = $this->postJson($owned, $payload)->assertCreated()->json('data.id');
    $extended = $this->postJson($owned, $payload)->assertCreated()->json('data.id');
    foreach ([$expiring, $extended] as $id) {
        $this->postJson("{$owned}/{$id}/publish")->assertOk();
        $this->getJson("{$catalog}/{$id}")->assertOk()->assertJsonPath('data.applicationDeadline', '2026-12-05');
    }
    $this->putJson("{$owned}/{$extended}", array_replace($payload, ['applicationDeadline' => '2026-12-07']))
        ->assertOk()->assertJsonPath('data.applicationDeadline', '2026-12-07');
    $this->putJson("{$owned}/{$extended}", validJobListingPayload())
        ->assertOk()->assertJsonPath('data.applicationDeadline', '2026-12-07');

    $this->travelTo(CarbonImmutable::parse('2026-12-05 17:00:00', 'UTC'));
    $this->getJson("{$catalog}/{$expiring}")->assertNotFound();
    $this->getJson($catalog)->assertOk()->assertJsonPath('data.pagination.total', 1)->assertJsonPath('data.items.0.id', $extended);
    $this->putJson("{$owned}/{$expiring}", array_replace($payload, ['applicationDeadline' => '2026-12-07']))->assertUnprocessable();
    $this->postJson("{$owned}/{$expiring}/publish")->assertUnprocessable();

    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->postJson("{$catalog}/{$expiring}/applications", ['coverLetter' => str_repeat('Applicable experience. ', 3)])
        ->assertNotFound();
    $this->postJson("{$catalog}/{$expiring}/application-draft", ['coverLetter' => 'Draft'])->assertNotFound();

    $this->artisan('jobs:close-expired')->expectsOutput('Closed 1 listings past their application deadline.')->assertSuccessful();
    $this->artisan('jobs:close-expired')->expectsOutput('Closed 0 listings past their application deadline.')->assertSuccessful();
    $this->assertDatabaseHas('job_listings', ['id' => $expiring, 'status' => JobListingStatus::Closed->value]);
    $this->assertDatabaseHas('job_listings', ['id' => $extended, 'status' => JobListingStatus::Published->value]);
    $this->travelBack();
});

test('only the owner can duplicate a listing into a private draft with a fresh pipeline', function () {
    $source = JobListing::factory()->closed()->create(['hiring_target' => 2]);
    JobApplication::factory()->for($source, 'jobListing')->create(['status' => JobApplicationStatus::Hired]);
    $endpoint = "/api/v1/employer/job-listings/{$source->id}/duplicate";
    $this->postJson($endpoint)->assertUnauthorized();

    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->postJson($endpoint)->assertForbidden();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->postJson($endpoint)->assertForbidden();

    Sanctum::actingAs($source->employer);
    $draft = $this->postJson($endpoint)->assertCreated()
        ->assertJsonPath('data.title', $source->title)
        ->assertJsonPath('data.description', $source->description)
        ->assertJsonPath('data.location', $source->location)
        ->assertJsonPath('data.hiringTarget', 2)
        ->assertJsonPath('data.hiredCount', 0)
        ->assertJsonPath('data.status', 'draft')
        ->assertJsonPath('data.publishedAt', null)
        ->assertJsonPath('data.moderationHidden', false)
        ->json('data.id');
    expect($draft)->not->toBe($source->id);
    $this->getJson("/api/v1/job-listings/{$draft}")->assertNotFound();
    $this->assertDatabaseMissing('job_applications', ['job_listing_id' => $draft]);
    expect($source->refresh()->status)->toBe(JobListingStatus::Closed);

    $source->forceFill(['moderation_hidden_at' => now()])->save();
    $this->postJson($endpoint)->assertUnprocessable();
    $this->assertDatabaseCount('job_listings', 2);
});

test('a hiring target is optional and can be edited without losing legacy update support', function () {
    $employer = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($employer);
    $listings = '/api/v1/employer/job-listings';

    foreach ([0, -1, 1.5, 4294967296] as $invalid) {
        $this->postJson($listings, validJobListingPayload(['hiringTarget' => $invalid]))
            ->assertJsonValidationErrors('hiringTarget');
    }

    $id = $this->postJson($listings, validJobListingPayload(['hiringTarget' => 3]))
        ->assertCreated()->assertJsonPath('data.hiringTarget', 3)->assertJsonPath('data.hiredCount', 0)->json('data.id');
    $this->putJson("{$listings}/{$id}", validJobListingPayload())
        ->assertOk()->assertJsonPath('data.hiringTarget', 3);
    $this->putJson("{$listings}/{$id}", validJobListingPayload(['hiringTarget' => null]))
        ->assertOk()->assertJsonPath('data.hiringTarget', null);
});

test('an employer can set a hiring target on a live listing using hires already recorded', function () {
    $job = JobListing::factory()->published()->create();
    JobApplication::factory()->for($job, 'jobListing')->count(2)->create(['status' => JobApplicationStatus::Hired]);
    $path = "/api/v1/employer/job-listings/{$job->id}";
    Sanctum::actingAs($job->employer);

    $this->putJson($path, validJobListingPayload(['hiringTarget' => 1]))
        ->assertUnprocessable()->assertJsonPath('message', 'The hiring target cannot be lower than the number of hires.');
    $this->getJson($path)->assertOk()->assertJsonPath('data.status', 'published')
        ->assertJsonPath('data.hiringTarget', null)->assertJsonPath('data.hiredCount', 2);
    $this->putJson($path, validJobListingPayload(['hiringTarget' => 2]))
        ->assertOk()->assertJsonPath('data.status', 'closed')->assertJsonPath('data.hiredCount', 2);
    $this->postJson("{$path}/publish")->assertUnprocessable();
});

test('suspended employers publications cannot be discovered, saved, or applied to until reactivated', function () {
    Notification::fake();
    $employer = User::factory()->create(['role' => 'employer']);
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $job = JobListing::factory()->for($employer, 'employer')->published()->create(['location' => 'Suspended City']);
    $employer->update(['suspended_at' => now()]);

    $this->getJson('/api/v1/job-listings')
        ->assertOk()
        ->assertJsonPath('data.items', [])
        ->assertJsonPath('data.facets.locations', []);
    $this->getJson("/api/v1/job-listings/{$job->id}")->assertNotFound();

    Sanctum::actingAs($candidate);
    $this->postJson("/api/v1/jobseeker/saved-jobs/{$job->id}")->assertNotFound();
    $payload = ['coverLetter' => 'I would welcome the opportunity to discuss my relevant experience for this role.'];
    $this->postJson("/api/v1/job-listings/{$job->id}/applications", $payload)->assertNotFound();
    $this->assertDatabaseCount('job_applications', 0);

    $employer->update(['suspended_at' => null]);
    $this->getJson("/api/v1/job-listings/{$job->id}")->assertOk();
    $this->postJson("/api/v1/job-listings/{$job->id}/applications", $payload)->assertCreated();
    expect($job->refresh()->status)->toBe(JobListingStatus::Published);
});

test('public search returns only published compact listings with filters and pagination', function () {
    $employer = User::factory()->create(['name' => 'Ascend Money', 'role' => 'employer']);

    JobListing::factory()->for($employer, 'employer')->published()->create([
        'title' => 'Backend Engineer, Payments',
        'location' => 'Remote',
        'employment_type' => EmploymentType::Remote,
        'category' => 'IT',
        'salary_minimum' => 85000,
        'salary_maximum' => 145000,
    ]);
    JobListing::factory()->for($employer, 'employer')->create(['title' => 'Draft Backend Role']);
    JobListing::factory()->for($employer, 'employer')->closed()->create(['title' => 'Closed Backend Role']);

    $this->getJson('/api/v1/job-listings?keyword=backend&location=Remote&employmentTypes[]=remote&category=IT&salaryCap=90000&perPage=10')
        ->assertSuccessful()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.items.0.title', 'Backend Engineer, Payments')
        ->assertJsonPath('data.items.0.employerName', 'Ascend Money')
        ->assertJsonPath('data.items.0.salary.currency', 'THB')
        ->assertJsonMissingPath('data.items.0.description')
        ->assertJsonMissingPath('data.items.0.employerId')
        ->assertJsonPath('data.facets.employmentTypes.3', EmploymentType::Remote->value);
});

test('search escapes wildcards so percent or underscore are treated as literals', function () {
    $employer = User::factory()->create(['name' => 'Tech Corp', 'role' => 'employer']);
    JobListing::factory()->for($employer, 'employer')->published()->create([
        'title' => 'C++ 100% Remote Role',
    ]);
    JobListing::factory()->for($employer, 'employer')->published()->create([
        'title' => 'Java Standard Role',
    ]);

    $this->getJson('/api/v1/job-listings?keyword=100%25')
        ->assertSuccessful()
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.items.0.title', 'C++ 100% Remote Role');

    $this->getJson('/api/v1/job-listings?keyword=%25')
        ->assertSuccessful()
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.items.0.title', 'C++ 100% Remote Role');
});

test('the sitemap feed contains only public listing ids', function () {
    $older = JobListing::factory()->published()->create(['published_at' => now()->subDay()]);
    $newer = JobListing::factory()->published()->create(['published_at' => now()]);
    JobListing::factory()->create();
    JobListing::factory()->published()->create(['status' => 'closed']);
    JobListing::factory()->published()->create(['application_deadline' => now('Asia/Bangkok')->subDay()->toDateString()]);
    JobListing::factory()->published()->create(['moderation_hidden_at' => now()]);
    $suspended = JobListing::factory()->published()->create();
    $suspended->employer->update(['suspended_at' => now()]);

    $this->getJson('/api/v1/job-listings/sitemap')->assertOk()->assertJsonPath('data', [$newer->id, $older->id]);
});

test('public detail returns a published listing and hides drafts', function () {
    $employer = User::factory()->create(['role' => 'employer']);
    $published = JobListing::factory()->for($employer, 'employer')->published()->create();
    $draft = JobListing::factory()->for($employer, 'employer')->create();

    $this->getJson("/api/v1/job-listings/{$published->id}")
        ->assertSuccessful()
        ->assertJsonPath('data.id', $published->id)
        ->assertJsonPath('data.description', $published->description);

    $this->getJson("/api/v1/job-listings/{$draft->id}")
        ->assertNotFound()
        ->assertJsonPath('success', false);
});

test('employer list is scoped to the owner with status counts and compact rows', function () {
    $employer = User::factory()->create(['role' => 'employer']);
    $otherEmployer = User::factory()->create(['role' => 'employer']);
    $draft = JobListing::factory()->for($employer, 'employer')->create(['title' => 'Owned Draft']);
    $published = JobListing::factory()->for($employer, 'employer')->published()->create(['title' => 'Owned Published']);
    JobApplication::factory()->for($published, 'jobListing')->create();
    JobApplication::factory()->for($published, 'jobListing')->status(JobApplicationStatus::Shortlisted)->create();
    JobListing::factory()->for($employer, 'employer')->closed()->create(['title' => 'Owned Closed']);
    JobListing::factory()->for($otherEmployer, 'employer')->published()->create(['title' => 'Other Employer Role']);
    Sanctum::actingAs($employer);

    $this->getJson('/api/v1/employer/job-listings?status=published&perPage=10')
        ->assertSuccessful()
        ->assertJsonPath('data.counts.total', 3)
        ->assertJsonPath('data.counts.draft', 1)
        ->assertJsonPath('data.counts.published', 1)
        ->assertJsonPath('data.counts.closed', 1)
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.items.0.id', $published->id)
        ->assertJsonPath('data.items.0.applicationsCount', 2)
        ->assertJsonPath('data.items.0.shortlistedCount', 1)
        ->assertJsonMissingPath('data.items.0.description')
        ->assertJsonMissing(['Other Employer Role']);

    $this->getJson("/api/v1/employer/job-listings/{$draft->id}")
        ->assertSuccessful()
        ->assertJsonPath('data.title', 'Owned Draft')
        ->assertJsonPath('data.status', JobListingStatus::Draft->value);
});

test('employer can filter owned listings by keyword across title location and category', function () {
    $employer = User::factory()->create(['role' => 'employer']);
    $golangJob = JobListing::factory()->for($employer, 'employer')->published()->create([
        'title' => 'Staff Go Distributed Systems Engineer',
        'location' => 'Bangkok',
        'category' => 'Backend',
    ]);
    $designJob = JobListing::factory()->for($employer, 'employer')->create([
        'title' => 'Principal Product Designer',
        'location' => 'Chiang Mai',
        'category' => 'Design',
    ]);
    Sanctum::actingAs($employer);

    $this->getJson('/api/v1/employer/job-listings?search=Distributed&perPage=10')
        ->assertSuccessful()
        ->assertJsonPath('data.counts.total', 2)
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.items.0.id', $golangJob->id);

    $this->getJson('/api/v1/employer/job-listings?search=Chiang+Mai&perPage=10')
        ->assertSuccessful()
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.items.0.id', $designJob->id);
});

test('employer can create update publish and close an owned listing', function () {
    $employer = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($employer);

    $created = $this->postJson('/api/v1/employer/job-listings', validJobListingPayload())
        ->assertCreated()
        ->assertJsonPath('data.status', JobListingStatus::Draft->value)
        ->json('data');

    $jobListingId = $created['id'];

    $this->putJson("/api/v1/employer/job-listings/{$jobListingId}", validJobListingPayload([
        'title' => 'Principal Backend Engineer',
    ]))->assertSuccessful()
        ->assertJsonPath('data.title', 'Principal Backend Engineer');

    $this->postJson("/api/v1/employer/job-listings/{$jobListingId}/publish")
        ->assertSuccessful()
        ->assertJsonPath('data.status', JobListingStatus::Published->value)
        ->assertJsonPath('message', 'Job listing published.');

    $this->getJson("/api/v1/job-listings/{$jobListingId}")->assertSuccessful();

    $this->postJson("/api/v1/employer/job-listings/{$jobListingId}/close")
        ->assertSuccessful()
        ->assertJsonPath('data.status', JobListingStatus::Closed->value);

    $this->getJson("/api/v1/job-listings/{$jobListingId}")->assertNotFound();
});

test('employers cannot manage another employers listing', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    $otherEmployer = User::factory()->create(['role' => 'employer']);
    $jobListing = JobListing::factory()->for($owner, 'employer')->create();
    Sanctum::actingAs($otherEmployer);

    $this->putJson("/api/v1/employer/job-listings/{$jobListing->id}", validJobListingPayload())
        ->assertForbidden()
        ->assertJsonPath('success', false);

    $this->getJson("/api/v1/employer/job-listings/{$jobListing->id}")
        ->assertForbidden()
        ->assertJsonPath('success', false);
});

test('jobseeker cannot create a listing and salary range is validated', function () {
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson('/api/v1/employer/job-listings')->assertForbidden();
    $this->postJson('/api/v1/employer/job-listings', validJobListingPayload())->assertForbidden();

    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->postJson('/api/v1/employer/job-listings', validJobListingPayload([
        'salaryMinimum' => 100000,
        'salaryMaximum' => 50000,
    ]))->assertUnprocessable()
        ->assertJsonValidationErrors(['salaryMaximum']);
});

test('jobseeker can list save and remove published job listings while non-jobseekers and non-published listings are rejected', function () {
    $employer = User::factory()->create(['role' => 'employer']);
    $jobseeker = User::factory()->create(['role' => 'jobseeker']);
    $otherJobseeker = User::factory()->create(['role' => 'jobseeker']);

    $publishedFirst = JobListing::factory()->for($employer, 'employer')->published()->create();
    $publishedSecond = JobListing::factory()->for($employer, 'employer')->published()->create();
    $draft = JobListing::factory()->for($employer, 'employer')->create();

    $this->getJson('/api/v1/jobseeker/saved-jobs')->assertUnauthorized();

    Sanctum::actingAs($employer);
    $this->getJson('/api/v1/jobseeker/saved-jobs')->assertForbidden();
    $this->postJson("/api/v1/jobseeker/saved-jobs/{$publishedFirst->id}")->assertForbidden();
    $this->deleteJson("/api/v1/jobseeker/saved-jobs/{$publishedFirst->id}")->assertForbidden();

    Sanctum::actingAs($jobseeker);

    $this->getJson('/api/v1/jobseeker/saved-jobs')
        ->assertSuccessful()
        ->assertJsonPath('data.jobListingIds', []);

    $this->postJson("/api/v1/jobseeker/saved-jobs/{$publishedFirst->id}")
        ->assertSuccessful()
        ->assertJsonPath('data.jobListingIds', [$publishedFirst->id]);

    $this->postJson("/api/v1/jobseeker/saved-jobs/{$publishedFirst->id}")
        ->assertSuccessful()
        ->assertJsonPath('data.jobListingIds', [$publishedFirst->id]);

    $this->postJson("/api/v1/jobseeker/saved-jobs/{$publishedSecond->id}")
        ->assertSuccessful()
        ->assertJsonPath('data.jobListingIds', [$publishedSecond->id, $publishedFirst->id]);

    $this->postJson("/api/v1/jobseeker/saved-jobs/{$draft->id}")
        ->assertNotFound()
        ->assertJsonPath('success', false);

    Sanctum::actingAs($otherJobseeker);
    $this->getJson('/api/v1/jobseeker/saved-jobs')
        ->assertSuccessful()
        ->assertJsonPath('data.jobListingIds', []);

    Sanctum::actingAs($jobseeker);
    $this->deleteJson("/api/v1/jobseeker/saved-jobs/{$publishedFirst->id}")
        ->assertSuccessful()
        ->assertJsonPath('data.jobListingIds', [$publishedSecond->id]);
});

test('public search supports savedOnly filter for authenticated jobseekers and rejects guests or non-jobseekers', function () {
    $employer = User::factory()->create(['role' => 'employer']);
    $jobseeker = User::factory()->create(['role' => 'jobseeker']);

    $savedRole = JobListing::factory()->for($employer, 'employer')->published()->create([
        'title' => 'Saved Platform Role',
    ]);
    JobListing::factory()->for($employer, 'employer')->published()->create([
        'title' => 'Unsaved Frontend Role',
    ]);

    $this->getJson('/api/v1/job-listings?savedOnly=true')->assertUnauthorized();

    Sanctum::actingAs($employer);
    $this->getJson('/api/v1/job-listings?savedOnly=true')->assertForbidden();

    Sanctum::actingAs($jobseeker);
    $this->postJson("/api/v1/jobseeker/saved-jobs/{$savedRole->id}")->assertSuccessful();

    $this->getJson('/api/v1/job-listings?savedOnly=true&perPage=10')
        ->assertSuccessful()
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonCount(1, 'data.items')
        ->assertJsonPath('data.items.0.id', $savedRole->id)
        ->assertJsonPath('data.items.0.title', 'Saved Platform Role');
});
