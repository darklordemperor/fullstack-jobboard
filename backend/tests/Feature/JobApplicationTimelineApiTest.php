<?php

use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

test('application detail is private and follows the hiring journey for both participants', function () {
    Notification::fake();
    $this->travelTo(Carbon::parse('2027-01-01T00:00:00Z'));
    $employer = User::factory()->create(['role' => 'employer']);
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $job = JobListing::factory()->for($employer, 'employer')->published()->create();
    Sanctum::actingAs($candidate);
    $applicationId = $this->postJson("/api/v1/job-listings/{$job->id}/applications", ['coverLetter' => str_repeat('My relevant experience and availability are described below. ', 2)])
        ->assertCreated()->json('data.id');
    $detail = "/api/v1/job-applications/{$applicationId}";
    $this->getJson($detail)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data.nextAction.type', 'review_application')
        ->assertJsonPath('data.nextAction.actor', 'employer')
        ->assertJsonPath('data.timeline.items.0.type', 'application_submitted');

    foreach (['jobseeker', 'employer', 'admin'] as $role) {
        Sanctum::actingAs(User::factory()->create(['role' => $role]));
        $this->getJson($detail)->assertForbidden()->assertJsonPath('data', null);
    }

    Sanctum::actingAs($employer);
    $pipeline = "/api/v1/employer/applications/{$applicationId}";
    $this->travel(1)->minute();
    $this->patchJson("{$pipeline}/status", ['status' => 'reviewing'])->assertOk();
    $this->travel(1)->minute();
    $this->patchJson("{$pipeline}/status", ['status' => 'shortlisted'])->assertOk();
    $this->getJson($detail)->assertOk()->assertJsonPath('data.nextAction.type', 'decide_next_step');
    $this->travel(1)->minute();
    $interviewId = $this->postJson("{$pipeline}/interviews", [
        'scheduledAt' => '2027-01-02T09:00:00Z', 'durationMinutes' => 60,
        'timezone' => 'UTC', 'location' => 'Conference room',
    ])->assertCreated()->json('data.id');
    $this->getJson($detail)->assertOk()->assertJsonPath('data.nextAction.type', 'confirm_interview')
        ->assertJsonPath('data.nextAction.actor', 'jobseeker')
        ->assertJsonPath('data.timeline.items.0.type', 'interview_scheduled');

    Sanctum::actingAs($candidate);
    $this->travel(1)->minute();
    $proposalId = $this->postJson("/api/v1/jobseeker/interviews/{$interviewId}/reschedule-requests", [
        'scheduledAt' => '2027-01-03T09:00:00Z', 'timezone' => 'UTC',
    ])->assertSuccessful()->json('data.rescheduleProposal.id');
    $this->getJson($detail)->assertOk()->assertJsonPath('data.nextAction.type', 'review_reschedule');
    Sanctum::actingAs($employer);
    $this->travel(1)->minute();
    $this->patchJson("/api/v1/employer/interviews/{$interviewId}/reschedule-requests/{$proposalId}", ['decision' => 'reject'])->assertOk();
    Sanctum::actingAs($candidate);
    $this->travel(1)->minute();
    $this->patchJson("/api/v1/jobseeker/interviews/{$interviewId}/confirm")->assertOk();
    $this->getJson($detail)->assertOk()->assertJsonPath('data.nextAction.type', 'attend_interview')->assertJsonPath('data.nextAction.actor', 'both');

    Sanctum::actingAs($employer);
    $this->travel(1)->minute();
    $offerId = $this->postJson("{$pipeline}/offers", ['terms' => 'Proposed terms'])->assertCreated()->json('data.offer.id');
    $this->getJson($detail)->assertOk()->assertJsonPath('data.nextAction.type', 'respond_to_offer')->assertJsonPath('data.nextAction.actor', 'jobseeker');
    Sanctum::actingAs($candidate);
    $this->travel(1)->minute();
    $this->patchJson("/api/v1/jobseeker/applications/{$applicationId}/offers/{$offerId}", ['decision' => 'accept'])->assertOk();
    $candidateDetail = $this->getJson($detail)->assertOk()->assertJsonPath('data.nextAction.type', 'none')
        ->assertJsonPath('data.application.status', 'hired')->assertJsonPath('data.timeline.pagination.total', 11)
        ->assertJsonPath('data.timeline.items.0.type', 'offer_accepted')->json('data.timeline');
    expect(array_column($candidateDetail['items'], 'type'))->toContain('interview_cancelled', 'application_shortlisted', 'interview_reschedule_requested', 'interview_reschedule_rejected');
    $this->getJson("{$detail}?page=2")->assertOk()->assertJsonPath('data.timeline.items.0.type', 'application_submitted');
    $this->getJson("{$detail}?page=0")->assertJsonValidationErrors('page');
    Sanctum::actingAs($employer);
    $this->getJson($detail)->assertOk()->assertJsonPath('data.timeline', $candidateDetail);
    $this->getJson('/api/v1/job-applications/999999')->assertNotFound();
});

test('the migration records only the application milestones available from legacy data', function () {
    if (DB::connection()->getDriverName() !== 'sqlite') {
        $this->markTestSkipped('This test replays schema changes inside the SQLite test transaction.');
    }

    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create([
        'created_at' => '2026-11-29 09:00:00',
        'status_changed_at' => '2026-11-30 09:00:00',
    ]);
    $migration = require database_path('migrations/2026_12_01_000100_create_job_application_timeline_events.php');
    $migration->down();
    $migration->up();

    Sanctum::actingAs($application->applicant);
    $items = $this->getJson("/api/v1/job-applications/{$application->id}")->assertOk()->json('data.timeline.items');
    expect(array_column($items, 'type'))->toBe(['application_shortlisted', 'application_submitted']);
    expect(array_column($items, 'occurredAt'))->toBe(['2026-11-30T09:00:00.000000Z', '2026-11-29T09:00:00.000000Z']);
});
