<?php

use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\JobOfferNotification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

test('accepting the last opening closes the listing and protects it from extra hires', function () {
    Notification::fake();
    $job = JobListing::factory()->published()->create(['hiring_target' => 2]);
    [$first, $last, $extra] = JobApplication::factory()->for($job, 'jobListing')
        ->status(JobApplicationStatus::Shortlisted)->count(3)->create()->all();
    $employer = $job->employer;
    Sanctum::actingAs($employer);

    $responsePaths = [];
    foreach ([$first, $last, $extra] as $application) {
        $offer = $this->postJson("/api/v1/employer/applications/{$application->id}/offers", ['terms' => 'Employment terms'])
            ->assertCreated()->json('data.offer.id');
        $responsePaths[$application->id] = "/api/v1/jobseeker/applications/{$application->id}/offers/{$offer}";
    }

    Sanctum::actingAs($first->applicant);
    $this->patchJson($responsePaths[$first->id], ['decision' => 'accept'])->assertOk()
        ->assertJsonPath('data.hiringTargetReached', false);
    $this->getJson("/api/v1/job-listings/{$job->id}")->assertOk()->assertJsonMissingPath('data.hiringTarget');

    Sanctum::actingAs($last->applicant);
    $this->patchJson($responsePaths[$last->id], ['decision' => 'accept'])->assertOk()
        ->assertJsonPath('data.hiringTargetReached', true);
    $this->patchJson($responsePaths[$last->id], ['decision' => 'accept'])->assertOk();
    $this->getJson("/api/v1/job-listings/{$job->id}")->assertNotFound();
    $this->getJson('/api/v1/job-listings')->assertOk()->assertJsonPath('data.items', []);

    Sanctum::actingAs($extra->applicant);
    $this->getJson("/api/v1/job-applications/{$extra->id}")->assertOk()
        ->assertJsonPath('data.application.hiringTargetReached', true)
        ->assertJsonPath('data.nextAction.type', 'none');
    $this->patchJson($responsePaths[$extra->id], ['decision' => 'accept'])->assertUnprocessable()
        ->assertJsonPath('errors.offer.0', 'All openings for this job have been filled.');
    $this->patchJson($responsePaths[$extra->id], ['decision' => 'decline'])->assertOk()
        ->assertJsonPath('data.status', 'shortlisted');
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->postJson("/api/v1/job-listings/{$job->id}/applications", ['coverLetter' => str_repeat('Relevant experience. ', 5)])
        ->assertNotFound();

    Sanctum::actingAs($employer);
    $this->postJson("/api/v1/employer/applications/{$extra->id}/offers", ['terms' => 'Try a new offer'])
        ->assertUnprocessable()->assertJsonPath('errors.offer.0', 'All openings for this job have been filled.');
    $this->getJson('/api/v1/employer/job-listings?status=closed')->assertOk()
        ->assertJsonPath('data.items.0.hiringTarget', 2)->assertJsonPath('data.items.0.hiredCount', 2);
    Notification::assertSentToTimes($employer, JobOfferNotification::class, 3);
});

test('only the owner can offer a shortlisted candidate and the candidate must accept before hiring', function () {
    Notification::fake();
    $application = JobApplication::factory()->create();
    $employer = $application->jobListing->employer;
    $applicant = $application->applicant;
    $offerPath = "/api/v1/employer/applications/{$application->id}/offers";
    $statusPath = "/api/v1/employer/applications/{$application->id}/status";
    $payload = ['terms' => 'Compensation and starting date as discussed.'];

    $this->postJson($offerPath, $payload)->assertUnauthorized();
    Sanctum::actingAs($applicant);
    $this->postJson($offerPath, $payload)->assertForbidden();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->postJson($offerPath, $payload)->assertForbidden();

    Sanctum::actingAs($employer);
    $this->postJson($offerPath, $payload)->assertUnprocessable();
    $this->patchJson($statusPath, ['status' => 'shortlisted'])->assertOk();
    $this->patchJson($statusPath, ['status' => 'hired'])->assertJsonValidationErrors('status');
    $this->postJson($offerPath, ['terms' => '   '])->assertJsonValidationErrors('terms');
    $this->postJson($offerPath, ['terms' => str_repeat('a', 3001)])->assertJsonValidationErrors('terms');

    $offerId = $this->postJson($offerPath, $payload)->assertCreated()
        ->assertJsonPath('data.status', 'shortlisted')
        ->assertJsonPath('data.offer.terms', $payload['terms'])
        ->assertJsonPath('data.offer.status', 'pending')
        ->assertJsonPath('data.offer.resolvedAt', null)
        ->json('data.offer.id');
    $this->postJson($offerPath, $payload)->assertUnprocessable();
    $interview = Interview::factory()->for($application)->create();
    $completed = Interview::factory()->for($application)->create(['status' => InterviewStatus::Completed]);
    $responsePath = "/api/v1/jobseeker/applications/{$application->id}/offers/{$offerId}";
    $this->patchJson($responsePath, ['decision' => 'accept'])->assertForbidden();

    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->patchJson($responsePath, ['decision' => 'accept'])->assertForbidden();
    $this->getJson('/api/v1/jobseeker/applications')->assertOk()->assertJsonPath('data.items', []);
    Sanctum::actingAs($applicant);
    $this->getJson('/api/v1/jobseeker/applications')->assertOk()->assertJsonPath('data.items.0.offer.id', $offerId);
    $this->patchJson($responsePath, ['decision' => 'maybe'])->assertJsonValidationErrors('decision');
    $this->patchJson($responsePath, ['decision' => 'accept'])->assertOk()
        ->assertJsonPath('data.status', 'hired')
        ->assertJsonPath('data.offer.status', 'accepted');
    $this->patchJson($responsePath, ['decision' => 'accept'])->assertOk();
    $this->patchJson($responsePath, ['decision' => 'decline'])->assertUnprocessable();
    expect($interview->refresh()->status)->toBe(InterviewStatus::Cancelled)
        ->and($completed->refresh()->status)->toBe(InterviewStatus::Completed);
    Notification::assertSentToTimes($applicant, JobOfferNotification::class, 1);
    Notification::assertSentToTimes($employer, JobOfferNotification::class, 1);
});

test('the deadline is normalized and locks both responses at the exact expiry instant', function () {
    Notification::fake();
    $this->travelTo(Carbon::parse('2027-01-01T00:00:00Z'));
    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    Sanctum::actingAs($application->jobListing->employer);
    $send = "/api/v1/employer/applications/{$application->id}/offers";
    $this->postJson($send, ['terms' => 'Test', 'expiresAt' => '2027-01-02T09:00:00'])->assertJsonValidationErrors('expiresAt');
    $this->postJson($send, ['terms' => 'Test', 'expiresAt' => '2026-12-31T23:59:59Z'])->assertUnprocessable();
    $this->postJson($send, ['terms' => 'Test', 'expiresAt' => '9999-12-31T23:59:59-07:00'])->assertUnprocessable();
    $first = $this->postJson($send, ['terms' => 'Expires today', 'expiresAt' => '2027-01-01T08:00:00+07:00'])->assertCreated()
        ->assertJsonPath('data.offer.expiresAt', '2027-01-01T01:00:00.000000Z')->json('data.offer.id');
    $this->travelTo(Carbon::parse('2027-01-01T00:59:59Z'));
    $this->postJson($send, ['terms' => 'Too soon'])->assertUnprocessable();
    $this->travelTo(Carbon::parse('2027-01-01T01:00:00Z'));

    Sanctum::actingAs($application->applicant);
    $respond = "/api/v1/jobseeker/applications/{$application->id}/offers/{$first}";
    foreach (['accept', 'decline'] as $decision) {
        $this->patchJson($respond, ['decision' => $decision])->assertUnprocessable()
            ->assertJsonPath('errors.offer.0', 'This job offer has expired.');
    }
    $history = "/api/v1/job-applications/{$application->id}/offers";
    $this->getJson($history)->assertOk()->assertJsonPath('data.items.0.status', 'expired')
        ->assertJsonPath('data.items.0.resolvedAt', '2027-01-01T01:00:00.000000Z');
    $this->getJson('/api/v1/jobseeker/applications')->assertOk()->assertJsonPath('data.items.0.offer.status', 'expired');
    $this->getJson("/api/v1/job-applications/{$application->id}")->assertOk()
        ->assertJsonPath('data.timeline.items.0.type', 'offer_expired')
        ->assertJsonPath('data.timeline.items.0.occurredAt', '2027-01-01T01:00:00.000000Z')
        ->assertJsonPath('data.nextAction.type', 'decide_next_step');

    Sanctum::actingAs($application->jobListing->employer);
    $this->patchJson("{$send}/{$first}/revoke")->assertUnprocessable();
    $this->postJson($send, ['terms' => 'Second offer'])->assertCreated()
        ->assertJsonPath('data.offer.expiresAt', '2027-01-08T01:00:00.000000Z');
    $this->getJson("{$history}?perPage=1&page=2")->assertOk()
        ->assertJsonPath('data.pagination.total', 2)
        ->assertJsonPath('data.items.0.id', $first)
        ->assertJsonPath('data.items.0.status', 'expired');
});

test('only the hiring employer can withdraw an open offer and view its versions with the candidate', function () {
    Notification::fake();
    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $history = "/api/v1/job-applications/{$application->id}/offers";
    $this->getJson($history)->assertUnauthorized();
    Sanctum::actingAs($application->jobListing->employer);
    $send = "/api/v1/employer/applications/{$application->id}/offers";
    $first = $this->postJson($send, ['terms' => 'Original terms'])->assertCreated()->json('data.offer.id');
    $revoke = "{$send}/{$first}/revoke";

    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->patchJson($revoke)->assertForbidden();
    $this->getJson($history)->assertForbidden();
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson($history)->assertForbidden();
    Sanctum::actingAs($application->applicant);
    $this->patchJson($revoke)->assertForbidden();

    Sanctum::actingAs($application->jobListing->employer);
    $this->patchJson($revoke)->assertOk()->assertJsonPath('data.status', 'shortlisted')
        ->assertJsonPath('data.offer.status', 'revoked');
    $this->patchJson($revoke)->assertOk();
    $next = $this->postJson($send, ['terms' => 'New terms'])->assertCreated()->json('data.offer.id');
    $this->patchJson($revoke)->assertUnprocessable();
    Sanctum::actingAs($application->applicant);
    $this->patchJson("/api/v1/jobseeker/applications/{$application->id}/offers/{$first}", ['decision' => 'accept'])->assertUnprocessable();
    $this->getJson("{$history}?perPage=51")->assertJsonValidationErrors('perPage');
    $this->getJson($history)->assertOk()
        ->assertJsonPath('data.items.0.id', $next)
        ->assertJsonPath('data.items.1.terms', 'Original terms')
        ->assertJsonPath('data.items.1.status', 'revoked');
    Notification::assertSentToTimes($application->applicant, JobOfferNotification::class, 3);
});

test('the offer migration preserves an existing offer without assigning a deadline', function () {
    if (DB::connection()->getDriverName() !== 'sqlite') {
        $this->markTestSkipped('This test replays schema changes inside the SQLite test transaction.');
    }

    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $migration = require database_path('migrations/2026_11_30_000100_create_job_offers_table.php');
    $migration->down();
    $key = str_repeat('d', 32);
    DB::table('job_applications')->where('id', $application->id)->update([
        'job_offer' => json_encode([
            'id' => $key, 'terms' => 'Existing offer', 'status' => 'pending',
            'sent_at' => '2026-11-30T09:00:00.123456+07:00', 'resolved_at' => null,
        ], JSON_THROW_ON_ERROR),
    ]);
    $migration->up();

    Sanctum::actingAs($application->applicant);
    $this->getJson("/api/v1/job-applications/{$application->id}/offers")->assertOk()
        ->assertJsonPath('data.items.0.id', $key)
        ->assertJsonPath('data.items.0.sentAt', '2026-11-30T02:00:00.123456Z')
        ->assertJsonPath('data.items.0.status', 'pending')
        ->assertJsonPath('data.items.0.expiresAt', null);
});

test('declining preserves the shortlist and an older offer cannot answer on behalf of a revision', function () {
    Notification::fake();
    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $employer = $application->jobListing->employer;
    $applicant = $application->applicant;
    $path = "/api/v1/employer/applications/{$application->id}/offers";
    Sanctum::actingAs($employer);
    $first = $this->postJson($path, ['terms' => 'Initial offer'])->assertCreated()->json('data.offer.id');
    Sanctum::actingAs($applicant);
    $decisionPath = "/api/v1/jobseeker/applications/{$application->id}/offers/{$first}";
    $this->patchJson($decisionPath, ['decision' => 'decline'])->assertOk()
        ->assertJsonPath('data.offer.status', 'declined')
        ->assertJsonPath('data.status', 'shortlisted');
    Sanctum::actingAs($employer);
    $second = $this->postJson($path, ['terms' => 'Revised offer'])->assertCreated()->json('data.offer.id');
    expect($second)->not->toBe($first);
    Sanctum::actingAs($applicant);
    $this->patchJson($decisionPath, ['decision' => 'accept'])->assertUnprocessable();
    $this->getJson('/api/v1/jobseeker/applications')->assertOk()
        ->assertJsonPath('data.items.0.offer.id', $second)
        ->assertJsonPath('data.items.0.offer.status', 'pending');
    Notification::assertSentToTimes($employer, JobOfferNotification::class, 1);
});

test('closing an application cancels its pending job offer', function (bool $withdraw) {
    Notification::fake();
    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    Sanctum::actingAs($application->jobListing->employer);
    $offerId = $this->postJson("/api/v1/employer/applications/{$application->id}/offers", ['terms' => 'Offer terms'])
        ->assertCreated()->json('data.offer.id');
    $candidatePath = "/api/v1/jobseeker/applications/{$application->id}";

    if ($withdraw) {
        Sanctum::actingAs($application->applicant);
        $this->patchJson("{$candidatePath}/withdraw")->assertOk()
            ->assertJsonPath('data.offer.status', 'cancelled');
    } else {
        $this->patchJson("/api/v1/employer/applications/{$application->id}/status", ['status' => 'rejected'])->assertOk()
            ->assertJsonPath('data.offer.status', 'cancelled');
        Sanctum::actingAs($application->applicant);
    }

    $this->patchJson("{$candidatePath}/offers/{$offerId}", ['decision' => 'accept'])->assertUnprocessable();
})->with([true, false]);
