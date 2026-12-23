<?php

use App\Infrastructure\Persistence\Eloquent\DeadlineReminders;
use App\Infrastructure\Storage\ClamAvScanner;
use App\Infrastructure\Storage\PrivateFileScans;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\DeadlineNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

test('closing windows sort undated jobs last and saved reminders respect edits and applications', function () {
    Notification::fake();
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($candidate);
    $today = now('Asia/Bangkok');
    $later = JobListing::factory()->published()->create(['application_deadline' => $today->copy()->addDays(7)->toDateString()]);
    $job = JobListing::factory()->published()->create(['application_deadline' => $today->toDateString()]);
    JobListing::factory()->published()->create();
    $this->getJson('/api/v1/job-listings?sort=closing_soon')->assertOk()->assertJsonPath('data.items.0.id', $job->id)->assertJsonPath('data.items.1.id', $later->id);
    $this->getJson('/api/v1/job-listings?closingWithinDays=3')->assertOk()->assertJsonCount(1, 'data.items');
    $this->postJson("/api/v1/jobseeker/saved-jobs/{$job->id}")->assertSuccessful();
    $this->artisan('jobs:deadline-reminders')->assertSuccessful();
    $this->artisan('jobs:deadline-reminders')->assertSuccessful();
    Notification::assertSentToTimes($candidate, DeadlineNotification::class, 1);
    $job->update(['application_deadline' => $today->copy()->addDays(2)->toDateString()]);
    $this->artisan('jobs:deadline-reminders')->assertSuccessful();
    Notification::assertSentToTimes($candidate, DeadlineNotification::class, 2);
    DB::table('job_applications')->insert(['job_listing_id' => $job->id, 'applicant_id' => $candidate->id, 'cover_letter' => 'Example', 'created_at' => now()]);
    expect(app(DeadlineReminders::class)->current(DB::table('deadline_deliveries')->orderByDesc('event')->value('event'), $candidate->id))->toBeFalse();
});

test('weekly delivery observes local time and deduplicates matches', function () {
    $this->travelTo(now()->utc()->setTime(0, 30));
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $base = '/api/v1/jobseeker/saved-searches';
    $id = $this->postJson($base, ['name' => 'Daily', 'filters' => []])->assertCreated()->json('data.id');
    $delivery = ['frequency' => 'weekly', 'time' => '08:00', 'timezone' => 'Asia/Bangkok', 'channel' => 'in_app'];
    $this->patchJson("$base/$id", ['digestEnabled' => true, 'delivery' => $delivery])->assertOk()->assertJsonPath('data.delivery.frequency', 'weekly');
    JobListing::factory()->published()->create(['published_at' => now()]);
    $this->artisan('jobs:saved-search-digests')->assertSuccessful();
    $this->assertDatabaseCount('notifications', 0);
    $this->travel(1)->hours();
    $this->artisan('jobs:saved-search-digests')->assertSuccessful();
    $this->assertDatabaseCount('notifications', 1);
    JobListing::factory()->published()->create(['published_at' => now()]);
    $this->travel(1)->days();
    $this->artisan('jobs:saved-search-digests')->assertSuccessful();
    $this->assertDatabaseCount('notifications', 1);
    $this->travel(6)->days();
    $this->artisan('jobs:saved-search-digests')->assertSuccessful();
    $this->assertDatabaseCount('notifications', 2);
});

test('only the latest pending offer triggers reminders and its expiry notifies the employer once', function () {
    Notification::fake();
    $job = JobListing::factory()->published()->create();
    $user = User::factory()->create(['role' => 'jobseeker']);
    $id = DB::table('job_applications')->insertGetId(['job_listing_id' => $job->id, 'applicant_id' => $user->id, 'status' => 'shortlisted', 'cover_letter' => 'Test', 'created_at' => now()]);
    foreach (['first', 'second'] as $key) {
        DB::table('job_offers')->insert(['job_application_id' => $id, 'offer_key' => $key, 'terms' => 'Job', 'status' => 'pending', 'sent_at' => now(), 'expires_at' => now()->addHour()]);
    }
    $this->artisan('jobs:deadline-reminders')->assertSuccessful();
    Notification::assertSentToTimes($user, DeadlineNotification::class, 1);
    $this->travel(2)->hours();
    $this->artisan('jobs:deadline-reminders')->assertSuccessful();
    $this->artisan('jobs:deadline-reminders')->assertSuccessful();
    Notification::assertSentToTimes($job->employer, DeadlineNotification::class, 1);
    DB::table('job_offers')->where('offer_key', 'second')->update(['status' => 'revoked']);
    expect(app(DeadlineReminders::class)->current('expired:2:24', $job->employer_id))->toBeFalse();
});

test('workday escalation is opt in and records automatic assignment only once', function () {
    $job = JobListing::factory()->published()->create();
    $user = User::factory()->create(['role' => 'jobseeker']);
    $id = DB::table('job_applications')->insertGetId(['job_listing_id' => $job->id, 'applicant_id' => $user->id, 'status' => 'submitted', 'cover_letter' => 'Test', 'created_at' => now()->subDays(3)]);
    Sanctum::actingAs($user);
    $path = '/api/v1/employer/workday';
    $rules = ['enabled' => true, 'hours' => 24, 'automatic' => true];
    $this->putJson("$path/assignment", $rules)->assertForbidden();
    Sanctum::actingAs($job->employer);
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    $this->getJson($path)->assertOk()->assertJsonPath('data.unassigned.0.applicationId', $id);
    $this->putJson("$path/assignment", $rules)->assertOk();
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    $this->assertDatabaseHas('job_applications', ['id' => $id, 'assigned_recruiter_id' => $job->employer_id]);
    expect(DB::table('recruiting_team_activity')->where('action', 'like', 'applications.auto_assigned.%')->count())->toBe(1);
});

test('recommendations explain weighted matches, honor independent work mode and isolate dismissals', function () {
    $path = '/api/v1/jobseeker/recommendations';
    $this->getJson($path)->assertUnauthorized();
    $job = JobListing::factory()->published()->create(['title' => 'Laravel engineer', 'employment_type' => 'full_time', 'work_mode' => 'remote', 'category' => 'Tech', 'location' => 'Bangkok', 'salary_minimum' => 50000, 'salary_maximum' => 90000]);
    $other = JobListing::factory()->published()->create(['employment_type' => 'internship', 'work_mode' => 'onsite']);
    JobListing::factory()->closed()->create();
    JobListing::factory()->published()->create(['application_deadline' => now()->subDays(3)->toDateString()]);
    Sanctum::actingAs($job->employer);
    $this->getJson($path)->assertForbidden();
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($candidate);
    $this->getJson($path)->assertOk()->assertJsonCount(2, 'data.items')->assertJsonPath('data.items.0.score', 0);
    $this->getJson('/api/v1/job-listings?employmentTypes[]=full_time&workMode=remote')->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.workMode', 'remote');
    $this->postJson('/api/v1/jobseeker/saved-searches', ['name' => 'My jobs', 'filters' => ['category' => 'Tech', 'location' => 'Bangkok', 'employmentTypes' => ['full_time'], 'workMode' => 'remote', 'salaryFloor' => 60000]])->assertCreated();
    DB::table('career_profiles')->insert(['jobseeker_id' => $candidate->id, 'details' => json_encode(['skills' => ['Laravel']])]);
    $this->getJson($path)->assertOk()->assertJsonPath('data.items.0.id', $job->id)->assertJsonPath('data.items.0.score', 100)->assertJsonCount(6, 'data.items.0.reasons');
    $this->deleteJson("$path/{$job->id}")->assertOk();
    DB::table('job_applications')->insert(['job_listing_id' => $other->id, 'applicant_id' => $candidate->id, 'cover_letter' => 'Test', 'created_at' => now()]);
    $this->getJson($path)->assertJsonCount(0, 'data.items');
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson($path)->assertJsonCount(2, 'data.items');
});

test('private scans show failure then recovery and recruiter commands record completion', function () {
    $contents = "%PDF-1.4\n%%EOF";
    Storage::fake('local')->put('test.pdf', $contents);
    $files = app(PrivateFileScans::class);
    $files->enqueue('test.pdf', $contents);
    $this->mock(ClamAvScanner::class)->shouldReceive('scan')->twice()->andReturn('unavailable', 'clean');
    $this->artisan('files:scan-private')->assertSuccessful();
    $this->assertDatabaseHas('scheduled_task_runs', ['command' => 'files:scan-private', 'status' => 'failed', 'failed' => 1]);
    $this->travel(6)->minutes();
    $this->artisan('files:scan-private')->assertSuccessful();
    expect($files->status('test.pdf'))->toBe('clean');
    $this->assertDatabaseHas('scheduled_task_runs', ['command' => 'files:scan-private', 'status' => 'succeeded', 'processed' => 1]);
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    $this->assertDatabaseHas('scheduled_task_runs', ['command' => 'applications:send-sla-reminders', 'status' => 'succeeded']);
});

test('instant search notifications use both channels and keep a history across several batches', function () {
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($candidate);
    $path = '/api/v1/jobseeker/saved-searches';
    $id = $this->postJson($path, ['name' => 'Remote', 'filters' => ['workMode' => 'remote']])->assertCreated()->json('data.id');
    $this->patchJson("$path/$id", ['digestEnabled' => true, 'delivery' => ['frequency' => 'instant']])->assertUnprocessable();
    $this->patchJson("$path/$id", ['digestEnabled' => true, 'delivery' => ['frequency' => 'instant', 'time' => '23:59', 'timezone' => 'Asia/Bangkok', 'channel' => 'both']])->assertOk();
    foreach ([1, 2] as $n) {
        $this->travel(1)->minutes();
        JobListing::factory()->published()->create(['employment_type' => 'full_time', 'work_mode' => 'remote', 'published_at' => now()]);
        $this->artisan('jobs:saved-search-digests --scheduled')->assertSuccessful();
        $this->artisan('jobs:saved-search-digests --scheduled')->assertSuccessful();
        $this->assertDatabaseCount('notifications', $n);
        $this->assertDatabaseCount('notification_mail_receipts', $n);
        $this->getJson($path)->assertJsonCount($n, 'data.items.0.history')->assertJsonPath('data.items.0.history.0.channel', 'both');
    }
});
