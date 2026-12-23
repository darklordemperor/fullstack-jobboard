<?php

use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Domain\JobApplications\Repositories\OnboardingChecklist;
use App\Infrastructure\Persistence\Eloquent\EloquentCandidateAccountClosure;
use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

test('listing template management preserves the source listing and respects workspace ownership', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    $listing = JobListing::factory()->for($owner, 'employer')->create();
    $base = '/api/v1/employer/job-listings';
    Sanctum::actingAs($owner);
    $this->putJson("{$base}/{$listing->id}/template", ['name' => 'Original'])->assertOk();
    $this->putJson("{$base}/{$listing->id}/template", ['name' => 'Existing'])->assertOk();
    $id = DB::table('job_listing_templates')->where('name', 'Original')->value('id');
    $this->patchJson("{$base}/templates/{$id}", ['name' => 'Existing'])->assertConflict();
    $this->patchJson("{$base}/templates/{$id}", ['name' => 'Renamed'])->assertOk()->assertJsonPath('data.name', 'Renamed');
    $this->getJson("{$base}/templates/{$id}")->assertOk()->assertJsonPath('data.title', $listing->title);
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->deleteJson("{$base}/templates/{$id}")->assertNotFound();
    Sanctum::actingAs($owner);
    $this->deleteJson("{$base}/templates/{$id}")->assertOk();
    $this->getJson("{$base}/templates/{$id}")->assertNotFound();
    $this->assertDatabaseHas('job_listings', ['id' => $listing->id, 'title' => $listing->title]);
});

test('opening a new recruiting round preserves prior applications and is idempotent', function () {
    $listing = JobListing::factory()->closed()->create();
    $oldApplication = JobApplication::factory()->for($listing, 'jobListing')->create();
    $oldApplication->offers()->create(['offer_key' => bin2hex(random_bytes(16)), 'terms' => 'Accepted example', 'status' => 'accepted', 'sent_at' => now(), 'resolved_at' => now()]);
    $path = "/api/v1/employer/job-listings/{$listing->id}/rounds";
    $deadline = now('Asia/Bangkok')->addDays(10)->toDateString();
    Sanctum::actingAs($listing->employer);
    $next = $this->postJson($path, ['applicationDeadline' => $deadline])->assertOk()->json('data.id');
    $this->postJson($path, ['applicationDeadline' => $deadline])->assertOk()->assertJsonPath('data.id', $next);
    $this->getJson($path)->assertOk()->assertJsonCount(2, 'data.items')
        ->assertJsonPath('data.items.0.applications', 1)->assertJsonPath('data.items.1.applications', 0)
        ->assertJsonPath('data.items.0.accepted', 1)->assertJsonPath('data.items.1.shortlisted', 0)
        ->assertJsonPath('data.items.1.deadline', $deadline)->assertJsonPath('data.items.1.status', 'draft');
    $this->assertDatabaseHas('job_applications', ['id' => $oldApplication->id, 'job_listing_id' => $listing->id]);
    $this->getJson("/api/v1/job-listings/{$next}")->assertNotFound();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($path)->assertNotFound();
});

test('the scheduled onboarding reminder sends each due item only to its responsible user', function () {
    $this->travelTo(now('Asia/Bangkok')->setTime(8, 15));
    $application = JobApplication::factory()->create(['status' => 'hired']);
    $checklist = app(OnboardingChecklist::class);
    $checklist->initialize($application->id, bin2hex(random_bytes(16)), $application->jobListing->employer_id, now()->subDay()->toDateTimeImmutable());

    $this->artisan('onboarding:send-reminders')->expectsOutput('Sent 1 onboarding task reminders.')->assertSuccessful();
    $this->artisan('onboarding:send-reminders')->expectsOutput('Sent 0 onboarding task reminders.')->assertSuccessful();
    expect($application->jobListing->employer->notifications()->sole()->data['type'])->toBe('onboarding_task_reminder');
    expect($application->applicant->notifications()->count())->toBe(0);
});

test('closing a candidate account blocks active applications and later redacts the record and queues resume removal', function () {
    $disk = Storage::fake('local');
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $application = JobApplication::factory()->for($candidate, 'applicant')->withResume()->create();
    $disk->put($application->resume_path, 'synthetic PDF');
    $path = '/api/v1/jobseeker/account-closure';
    Sanctum::actingAs($candidate);
    $this->getJson($path)->assertOk()->assertJsonPath('data.openApplications', 1)->assertJsonPath('data.resumeCopies', 1);
    $this->postJson($path, ['password' => 'password', 'confirmed' => true])->assertConflict();
    $application->update(['status' => 'rejected']);
    $this->postJson($path, ['password' => 'wrong', 'confirmed' => true])->assertUnprocessable();
    $this->postJson($path, ['password' => 'password', 'confirmed' => true])->assertOk();

    $this->assertDatabaseHas('job_applications', ['id' => $application->id, 'status' => 'rejected', 'cover_letter' => '', 'resume_path' => null]);
    expect($candidate->fresh()->isSuspended())->toBeTrue();
    expect($candidate->fresh()->email)->toEndWith('@closed.invalid');
    app(EloquentCandidateAccountClosure::class)
        ->purgeResumes(app(ResumeStorage::class));
    $disk->assertMissing($application->resume_path);
    $this->assertDatabaseCount('candidate_resume_purges', 0);
});

test('recruiting workday shows assigned items and the latest incoming message even after it has been read', function () {
    $this->travelTo(now('Asia/Bangkok')->setTime(10, 0));
    $job = JobListing::factory()->published()->create();
    $app = JobApplication::factory()->for($job, 'jobListing')->create(['assigned_recruiter_id' => $job->employer_id]);
    Interview::factory()->for($app)->create(['scheduled_at' => now()->addHour()]);
    DB::table('offer_approvals')->insert(['job_application_id' => $app->id, 'author_id' => $job->employer_id, 'terms' => 'Terms', 'status' => 'pending']);
    DB::table('application_messages')->insert([
        'job_application_id' => $app->id, 'author_id' => $app->applicant_id, 'author_name' => 'Candidate',
        'author_role' => 'jobseeker', 'client_key' => Str::uuid()->toString(), 'body' => 'Could we meet tomorrow?', 'created_at' => now(),
    ]);
    DB::table('application_message_reads')->insert([
        'job_application_id' => $app->id, 'user_id' => $job->employer_id, 'read_through_id' => DB::table('application_messages')->max('id'),
    ]);
    Sanctum::actingAs($job->employer);
    $this->putJson('/api/v1/employer/message-templates', ['name' => 'Interview invite', 'body' => 'Could you attend an interview?'])
        ->assertOk()->assertJsonPath('data.name', 'Interview invite');
    $this->getJson('/api/v1/employer/workday')->assertOk()->assertJsonPath('data.assigned.0.applicationId', $app->id)
        ->assertJsonPath('data.waitingForReply.0.applicationId', $app->id)->assertJsonPath('data.interviews.0.applicationId', $app->id)
        ->assertJsonPath('data.pendingOffers.0.applicationId', $app->id);
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson('/api/v1/employer/message-templates')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/employer/workday')->assertOk()->assertJsonCount(0, 'data.assigned')->assertJsonCount(0, 'data.waitingForReply');
});

test('campaign counting deduplicates repeat visits and includes saved applications in the same report', function () {
    $job = JobListing::factory()->published()->create();
    $data = ['campaign' => 'university-fair', 'visitKey' => Str::uuid()->toString()];
    foreach (['opened', 'opened', 'started'] as $event) {
        $this->postJson("/api/v1/job-listings/{$job->id}/campaign-events", $data + ['event' => $event])->assertOk();
    }
    JobApplication::factory()->for($job, 'jobListing')->create(['source' => 'campaign:university-fair']);
    Sanctum::actingAs($job->employer);
    $this->getJson("/api/v1/employer/job-listings/{$job->id}/hiring-report")->assertOk()->assertJsonPath('data.campaignFunnel.0', [
        'campaign' => 'university-fair', 'opened' => 1, 'started' => 1, 'submitted' => 1,
    ]);
});

test('workspace owners can filter their own recorded recruiting events by type and Bangkok date', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    $other = User::factory()->create(['role' => 'employer']);
    foreach ([[$owner, 'listings.publish', '2026-12-09 17:05:00'], [$owner, 'applications.assignRecruiter', '2026-12-09 17:08:00'], [$other, 'listings.publish', '2026-12-09 17:05:00'], [$owner, 'listings.publish', '2026-12-09 16:59:59']] as [$actor, $action, $date]) {
        DB::table('recruiting_team_activity')->insert(['owner_id' => $actor->id, 'actor_name' => $actor->name, 'action' => $action, 'created_at' => $date]);
    }
    Sanctum::actingAs($owner);
    $this->getJson('/api/v1/employer/team/activity?type=listings&from=2026-12-10&to=2026-12-10')
        ->assertOk()->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.action', 'listings.publish');
});

test('retention requires admin confirmation and preserves the application after removing an eligible synthetic attachment', function () {
    config(['resume-retention.days' => 30]);
    $disk = Storage::fake('local');
    $old = JobApplication::factory()->withResume()->create(['status' => 'rejected', 'status_changed_at' => now()->subDays(31)]);
    $open = JobApplication::factory()->withResume()->create(['resume_path' => 'resumes/test/open.pdf', 'status_changed_at' => now()->subDays(31)]);
    $disk->put($old->resume_path, 'old synthetic PDF');
    $disk->put($open->resume_path, 'open synthetic PDF');
    $path = '/api/v1/admin/resume-retention';
    Sanctum::actingAs($old->applicant);
    $this->getJson($path)->assertForbidden();
    Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    $this->getJson($path)->assertOk()->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.id', $old->id);
    $this->postJson("{$path}/{$old->id}")->assertJsonValidationErrors('confirmed');
    $this->postJson("{$path}/{$open->id}", ['confirmed' => true])->assertUnprocessable();
    $this->postJson("{$path}/{$old->id}", ['confirmed' => true])->assertOk();
    $this->postJson("{$path}/{$old->id}", ['confirmed' => true])->assertOk();
    $disk->assertMissing($old->resume_path)->assertExists($open->resume_path);
    $this->assertDatabaseHas('job_applications', ['id' => $old->id, 'resume_path' => null, 'status' => 'rejected']);
    $this->assertDatabaseCount('resume_retention_actions', 1);
});
