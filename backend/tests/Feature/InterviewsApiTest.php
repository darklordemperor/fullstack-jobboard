<?php

use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\InterviewReminder;
use App\Notifications\InterviewRescheduleProposalNotification;
use App\Notifications\InterviewScheduledNotification;
use App\Notifications\InterviewStatusChangedNotification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

function interviewFixture(JobApplicationStatus $status = JobApplicationStatus::Shortlisted): array
{
    $employer = User::factory()->create(['role' => 'employer']);
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $job = JobListing::factory()->for($employer, 'employer')->published()->create();
    $application = JobApplication::factory()
        ->for($job, 'jobListing')
        ->for($candidate, 'applicant')
        ->status($status)
        ->create();

    return [$employer, $candidate, $application];
}

function validInterviewPayload(array $overrides = []): array
{
    return array_merge([
        'scheduledAt' => now()->addDays(2)->setTime(10, 0)->toIso8601String(),
        'durationMinutes' => 60,
        'timezone' => 'Asia/Bangkok',
        'location' => 'https://meet.example/interview',
        'notes' => 'Technical discussion and system design.',
    ], $overrides);
}

test('owner employer schedules a shortlisted candidate with a compact documented response', function () {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    Sanctum::actingAs($employer);

    $this->postJson("/api/v1/employer/applications/{$application->id}/interviews", validInterviewPayload())
        ->assertCreated()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.jobApplicationId', $application->id)
        ->assertJsonPath('data.candidate.id', $candidate->id)
        ->assertJsonPath('data.status', InterviewStatus::Scheduled->value)
        ->assertJsonMissingPath('data.candidate.password')
        ->assertJsonStructure(['data' => [
            'id', 'jobApplicationId', 'jobListing', 'employer', 'candidate',
            'scheduledAt', 'endsAt', 'durationMinutes', 'timezone', 'location',
            'notes', 'status', 'confirmedAt', 'cancelledAt', 'completedAt',
        ]]);

    $this->assertDatabaseHas('interviews', [
        'job_application_id' => $application->id,
        'employer_id' => $employer->id,
        'candidate_id' => $candidate->id,
        'status' => InterviewStatus::Scheduled->value,
    ]);
    Notification::assertSentTo($candidate, InterviewScheduledNotification::class);
});

test('scheduling enforces role ownership application state and validation', function () {
    [$employer, , $application] = interviewFixture(JobApplicationStatus::Reviewing);
    $otherEmployer = User::factory()->create(['role' => 'employer']);

    Sanctum::actingAs($otherEmployer);
    $this->postJson("/api/v1/employer/applications/{$application->id}/interviews", validInterviewPayload())
        ->assertForbidden();

    Sanctum::actingAs($employer);
    $this->postJson("/api/v1/employer/applications/{$application->id}/interviews", validInterviewPayload())
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Only shortlisted applications can be scheduled for an interview.');

    $this->postJson("/api/v1/employer/applications/{$application->id}/interviews", validInterviewPayload([
        'scheduledAt' => now()->subHour()->toIso8601String(),
        'durationMinutes' => 10,
        'timezone' => 'Not/AZone',
        'location' => '',
    ]))->assertUnprocessable()
        ->assertJsonValidationErrors(['scheduledAt', 'durationMinutes', 'timezone', 'location']);
});

test('overlapping employer or candidate schedules are rejected while adjacent times are allowed', function () {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    $startsAt = now()->addDays(3)->setTime(10, 0)->startOfMinute();
    Interview::factory()->create([
        'job_application_id' => $application->id,
        'employer_id' => $employer->id,
        'candidate_id' => $candidate->id,
        'scheduled_at' => $startsAt,
        'duration_minutes' => 60,
    ]);
    Sanctum::actingAs($employer);

    $this->postJson("/api/v1/employer/applications/{$application->id}/interviews", validInterviewPayload([
        'scheduledAt' => $startsAt->copy()->addMinutes(30)->toIso8601String(),
    ]))->assertUnprocessable()
        ->assertJsonPath('message', 'The employer or candidate already has an overlapping interview.');

    $this->postJson("/api/v1/employer/applications/{$application->id}/interviews", validInterviewPayload([
        'scheduledAt' => $startsAt->copy()->addHour()->toIso8601String(),
    ]))->assertCreated();
});

test('both participants receive one reminder for the current interview time after a reschedule', function () {
    Notification::fake();
    $start = Carbon::parse('2026-12-05T10:00:00Z');
    $this->travelTo($start);
    [$employer, $candidate, $application] = interviewFixture();
    $candidate->forceFill(['notification_timezone' => 'America/New_York'])->save();
    $interview = Interview::factory()->create([
        'job_application_id' => $application->id,
        'employer_id' => $employer->id,
        'candidate_id' => $candidate->id,
        'scheduled_at' => $start->copy()->addMinutes(40),
        'timezone' => 'Asia/Bangkok',
    ]);
    Interview::factory()->create([
        'status' => InterviewStatus::Cancelled,
        'scheduled_at' => $start->copy()->addMinutes(20),
    ]);
    Sanctum::actingAs($employer);
    $reschedule = "/api/v1/employer/interviews/{$interview->id}/reschedule";
    $this->patchJson($reschedule, validInterviewPayload(['scheduledAt' => $start->copy()->addHours(3)->toIso8601String()]))->assertOk();
    $this->artisan('interviews:send-reminders')->expectsOutput('Interview reminders sent for 0 appointments, failed 0.')->assertSuccessful();
    $this->assertDatabaseCount('notifications', 0);

    $this->travelTo($start->copy()->addHours(2));
    $this->artisan('interviews:send-reminders')->expectsOutput('Interview reminders sent for 1 appointments, failed 0.')->assertSuccessful();
    $this->artisan('interviews:send-reminders')->expectsOutput('Interview reminders sent for 0 appointments, failed 0.')->assertSuccessful();
    $this->assertDatabaseCount('notifications', 2);
    $this->assertDatabaseHas('notifications', ['notifiable_id' => $employer->id, 'type' => InterviewReminder::class]);
    $this->assertDatabaseHas('notifications', ['notifiable_id' => $candidate->id, 'type' => InterviewReminder::class]);
    $this->getJson('/api/v1/notifications')->assertOk()
        ->assertJsonPath('data.items.0.title', 'Interview starts soon')
        ->assertJsonPath('data.items.0.url', "/employer/applications/{$application->id}");
    Sanctum::actingAs($candidate);
    $this->getJson('/api/v1/notifications')->assertOk()
        ->assertJsonPath('data.items.0.title', 'Interview starts soon')
        ->assertJsonPath('data.items.0.url', "/jobseeker/applications/{$application->id}")
        ->assertJsonPath('data.items.0.message', fn (string $message) => str_contains($message, '8:00 AM EST'));

    Sanctum::actingAs($employer);
    $this->patchJson($reschedule, validInterviewPayload(['scheduledAt' => $start->copy()->addHours(6)->toIso8601String()]))->assertOk();
    $this->assertDatabaseHas('interviews', ['id' => $interview->id, 'reminded_at' => null]);
    $this->travelTo($start->copy()->addHours(5));
    $this->artisan('interviews:send-reminders')->expectsOutput('Interview reminders sent for 1 appointments, failed 0.')->assertSuccessful();
    $this->assertDatabaseCount('notifications', 4);
    $this->travelBack();
});

test('candidate sees only owned interviews and can confirm a scheduled interview', function () {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    $interview = Interview::factory()->create([
        'job_application_id' => $application->id,
        'employer_id' => $employer->id,
        'candidate_id' => $candidate->id,
    ]);
    Interview::factory()->create();
    Sanctum::actingAs($candidate);

    $this->getJson('/api/v1/jobseeker/interviews?status=scheduled')
        ->assertSuccessful()
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.counts.total', 1)
        ->assertJsonPath('data.counts.scheduled', 1)
        ->assertJsonPath('data.counts.confirmed', 0)
        ->assertJsonCount(1, 'data.items')
        ->assertJsonPath('data.items.0.id', $interview->id);

    $this->patchJson("/api/v1/jobseeker/interviews/{$interview->id}/confirm")
        ->assertSuccessful()
        ->assertJsonPath('data.status', InterviewStatus::Confirmed->value);

    Notification::assertSentTo($employer, InterviewStatusChangedNotification::class);
});

test('employer can reschedule cancel and list only owned interviews', function () {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    $interview = Interview::factory()->create([
        'job_application_id' => $application->id,
        'employer_id' => $employer->id,
        'candidate_id' => $candidate->id,
    ]);
    Sanctum::actingAs($employer);

    $this->patchJson("/api/v1/employer/interviews/{$interview->id}/reschedule", validInterviewPayload([
        'durationMinutes' => 45,
        'location' => 'Conference room 2',
    ]))->assertSuccessful()
        ->assertJsonPath('data.durationMinutes', 45)
        ->assertJsonPath('data.location', 'Conference room 2')
        ->assertJsonPath('data.calendarSequence', 1)
        ->assertJsonPath('data.previousSlot.startsAt', $interview->scheduled_at->utc()->format('Y-m-d\TH:i:s.u\Z'))
        ->assertJsonPath('data.previousSlot.timezone', $interview->timezone)
        ->assertJsonPath('data.status', InterviewStatus::Scheduled->value);

    $this->getJson('/api/v1/employer/interviews?status=scheduled')
        ->assertSuccessful()
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.counts.total', 1)
        ->assertJsonPath('data.counts.scheduled', 1)
        ->assertJsonPath('data.items.0.candidate.email', $candidate->email);

    $this->patchJson("/api/v1/employer/interviews/{$interview->id}/cancel")
        ->assertSuccessful()
        ->assertJsonPath('data.calendarSequence', 2)
        ->assertJsonPath('data.previousSlot.startsAt', $interview->scheduled_at->utc()->format('Y-m-d\TH:i:s.u\Z'))
        ->assertJsonPath('data.status', InterviewStatus::Cancelled->value);

    Notification::assertSentToTimes($candidate, InterviewScheduledNotification::class, 1);
    Notification::assertSentTo($candidate, InterviewStatusChangedNotification::class);
});

test('employer completes only a confirmed interview after it ends', function () {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    $interview = Interview::factory()->create([
        'job_application_id' => $application->id,
        'employer_id' => $employer->id,
        'candidate_id' => $candidate->id,
        'scheduled_at' => now()->subHours(2),
        'duration_minutes' => 60,
        'status' => InterviewStatus::Confirmed,
        'confirmed_at' => now()->subDays(2),
    ]);
    Sanctum::actingAs($employer);

    $this->patchJson("/api/v1/employer/interviews/{$interview->id}/complete")
        ->assertSuccessful()
        ->assertJsonPath('data.status', InterviewStatus::Completed->value);

    Notification::assertSentTo($candidate, InterviewStatusChangedNotification::class);
});

test('only the owner can record a confirmed interview no-show at its exact end time', function () {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    $end = Carbon::parse('2027-01-01T04:00:00Z');
    $this->travelTo($end->copy()->subSecond());
    $interview = Interview::factory()->for($application)->create([
        'scheduled_at' => $end->copy()->subHour(),
        'duration_minutes' => 60,
        'status' => InterviewStatus::Confirmed,
        'confirmed_at' => $end->copy()->subDay(),
    ]);
    $url = "/api/v1/employer/interviews/{$interview->id}";

    $this->patchJson("{$url}/no-show")->assertUnauthorized();
    Sanctum::actingAs($candidate);
    $this->patchJson("{$url}/no-show")->assertForbidden();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->patchJson("{$url}/no-show")->assertForbidden();
    Sanctum::actingAs($employer);
    $this->getJson('/api/v1/employer/interviews')->assertOk()->assertJsonPath('data.items.0.canRecordOutcome', false);
    $this->patchJson("{$url}/no-show")->assertUnprocessable();
    $this->patchJson("{$url}/complete")->assertUnprocessable();
    Notification::assertNothingSent();

    $this->travelTo($end);
    $this->getJson('/api/v1/employer/interviews')->assertOk()->assertJsonPath('data.items.0.canRecordOutcome', true);
    $this->patchJson("{$url}/no-show")->assertOk()
        ->assertJsonPath('data.status', 'no_show')
        ->assertJsonPath('data.noShowAt', '2027-01-01T04:00:00.000000Z')
        ->assertJsonPath('data.canRecordOutcome', false)
        ->assertJsonPath('data.canCandidateRespond', false)
        ->assertJsonPath('data.completedAt', null);
    $this->travelTo($end->copy()->addHour());
    $this->patchJson("{$url}/no-show")->assertOk()->assertJsonPath('data.noShowAt', '2027-01-01T04:00:00.000000Z');
    $this->patchJson("{$url}/complete")->assertUnprocessable();
    $this->patchJson("{$url}/cancel")->assertUnprocessable();
    $this->getJson('/api/v1/employer/interviews?status=no_show')->assertOk()
        ->assertJsonPath('data.items.0.id', $interview->id)->assertJsonPath('data.counts.noShow', 1);
    expect($application->refresh()->status)->toBe(JobApplicationStatus::Shortlisted);
    Notification::assertSentToTimes($candidate, InterviewStatusChangedNotification::class, 1);
    Notification::assertSentTo($candidate, InterviewStatusChangedNotification::class, fn ($notification) => $notification->status === 'marked as a no-show');

    Sanctum::actingAs($candidate);
    $this->getJson('/api/v1/jobseeker/interviews?status=no_show')->assertOk()
        ->assertJsonPath('data.items.0.status', 'no_show')->assertJsonPath('data.counts.noShow', 1);
});

test('an unconfirmed past interview cannot be recorded as a no-show', function () {
    Notification::fake();
    [$employer, , $application] = interviewFixture();
    $interview = Interview::factory()->for($application)->create(['scheduled_at' => now()->subDay()]);
    Sanctum::actingAs($employer);
    $this->patchJson("/api/v1/employer/interviews/{$interview->id}/no-show")->assertUnprocessable();
    expect($interview->refresh()->status)->toBe(InterviewStatus::Scheduled);
    Notification::assertNothingSent();
});

test('completed interview feedback keeps authored revisions private to the recruiting workspace', function () {
    $interview = Interview::factory()->create();
    $url = "/api/v1/employer/interviews/{$interview->id}/feedback";
    Sanctum::actingAs($interview->employer);
    $this->postJson($url, ['score' => 3, 'body' => 'Initial notes'])->assertUnprocessable();
    $interview->forceFill(['status' => InterviewStatus::Completed, 'completed_at' => now()])->save();
    $this->postJson($url, ['score' => 9, 'body' => 'Invalid'])->assertJsonValidationErrors('score');
    $this->postJson($url, ['score' => 3, 'body' => 'Initial notes'])->assertCreated();
    $this->postJson($url, ['score' => 4, 'body' => 'Revised summary'])->assertCreated();
    $this->postJson($url, ['score' => 4, 'body' => 'Revised summary'])->assertCreated();
    $this->getJson($url)->assertOk()->assertJsonCount(2, 'data.items')
        ->assertJsonPath('data.myLatest.score', 4)
        ->assertJsonPath('data.items.1.body', 'Initial notes')
        ->assertJsonPath('data.items.0.authorName', $interview->employer->name);

    Sanctum::actingAs($interview->candidate);
    $this->getJson($url)->assertForbidden();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($url)->assertNotFound();
});

test('withdrawing or rejecting an application cancels its open interviews and keeps completed interviews', function (string $action) {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    $interview = Interview::factory()->create([
        'job_application_id' => $application->id,
        'employer_id' => $employer->id,
        'candidate_id' => $candidate->id,
        'status' => $action === 'withdrawn' ? InterviewStatus::Scheduled : InterviewStatus::Confirmed,
    ]);
    $completed = Interview::factory()->create([
        'job_application_id' => $application->id,
        'employer_id' => $employer->id,
        'candidate_id' => $candidate->id,
        'status' => InterviewStatus::Completed,
    ]);

    if ($action === 'withdrawn') {
        Sanctum::actingAs($candidate);
        $this->patchJson("/api/v1/jobseeker/applications/{$application->id}/withdraw")
            ->assertOk()->assertJsonPath('data.status', 'withdrawn');
    } else {
        Sanctum::actingAs($employer);
        $this->patchJson("/api/v1/employer/applications/{$application->id}/status", ['status' => 'rejected'])
            ->assertOk()->assertJsonPath('data.status', 'rejected');
    }

    expect($interview->refresh()->status)->toBe(InterviewStatus::Cancelled)
        ->and($interview->cancelled_at)->not->toBeNull()
        ->and($interview->calendar_sequence)->toBe(1)
        ->and($completed->refresh()->status)->toBe(InterviewStatus::Completed);
    Notification::assertSentToTimes($candidate, InterviewStatusChangedNotification::class, 1);
    Notification::assertSentToTimes($employer, InterviewStatusChangedNotification::class, 1);

    Sanctum::actingAs($candidate);
    $this->patchJson("/api/v1/jobseeker/interviews/{$interview->id}/confirm")
        ->assertUnprocessable();
})->with(['withdrawn', 'rejected']);

test('existing open interviews for withdrawn applications are repaired without changing completed or open application history', function () {
    [, , $withdrawn] = interviewFixture(JobApplicationStatus::Withdrawn);
    [, , $shortlisted] = interviewFixture();
    $inconsistent = Interview::factory()->for($withdrawn, 'jobApplication')->create();
    $completed = Interview::factory()->for($withdrawn, 'jobApplication')
        ->create(['status' => InterviewStatus::Completed]);
    $valid = Interview::factory()->for($shortlisted, 'jobApplication')->create();

    $migration = require database_path('migrations/2026_11_29_000000_cancel_open_interviews_for_closed_applications.php');
    $migration->up();

    expect($inconsistent->refresh()->status)->toBe(InterviewStatus::Cancelled)
        ->and($inconsistent->cancelled_at)->not->toBeNull()
        ->and($completed->refresh()->status)->toBe(InterviewStatus::Completed)
        ->and($valid->refresh()->status)->toBe(InterviewStatus::Scheduled);
});

test('offset interview times are compared and stored as the same UTC instant on scheduling and rescheduling', function () {
    Notification::fake();
    [$employer, , $application] = interviewFixture();
    Sanctum::actingAs($employer);
    $localStart = now('Asia/Bangkok')->addDays(2)->setTime(10, 0);
    $expectedStart = $localStart->copy()->utc()->format('Y-m-d\TH:i:s.u\Z');
    $localReschedule = $localStart->copy()->addDay();
    $expectedReschedule = $localReschedule->copy()->utc()->format('Y-m-d\TH:i:s.u\Z');
    $url = "/api/v1/employer/applications/{$application->id}/interviews";

    $id = $this->postJson($url, validInterviewPayload(['scheduledAt' => $localStart->toIso8601String()]))
        ->assertCreated()
        ->assertJsonPath('data.scheduledAt', $expectedStart)
        ->json('data.id');

    $this->postJson($url, validInterviewPayload(['scheduledAt' => $expectedStart]))
        ->assertUnprocessable();
    $this->patchJson("/api/v1/employer/interviews/{$id}/reschedule", validInterviewPayload([
        'scheduledAt' => $localReschedule->toIso8601String(),
    ]))->assertOk()->assertJsonPath('data.scheduledAt', $expectedReschedule);
    $this->getJson('/api/v1/employer/interviews')
        ->assertOk()->assertJsonPath('data.items.0.scheduledAt', $expectedReschedule);
});

test('candidate decline is terminal, releases its slot, and does not withdraw the application', function () {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    $interview = Interview::factory()->for($application, 'jobApplication')->create();
    $path = "/api/v1/jobseeker/interviews/{$interview->id}/decline";

    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->patchJson($path)->assertForbidden();
    Sanctum::actingAs($employer);
    $this->patchJson($path)->assertForbidden();
    Sanctum::actingAs($candidate);
    $this->patchJson($path)->assertOk()
        ->assertJsonPath('data.status', 'declined')->assertJsonPath('data.canCandidateRespond', false)
        ->assertJsonPath('data.cancelledAt', null)->assertJsonStructure(['data' => ['declinedAt']]);
    $this->patchJson($path)->assertUnprocessable();
    $this->getJson('/api/v1/jobseeker/interviews?status=declined')
        ->assertOk()->assertJsonPath('data.counts.declined', 1)->assertJsonPath('data.items.0.id', $interview->id);
    expect($application->refresh()->status)->toBe(JobApplicationStatus::Shortlisted);
    Notification::assertSentToTimes($employer, InterviewStatusChangedNotification::class, 1);

    Sanctum::actingAs($employer);
    $this->postJson("/api/v1/employer/applications/{$application->id}/interviews", validInterviewPayload([
        'scheduledAt' => $interview->scheduled_at->toIso8601String(),
    ]))->assertCreated();
});

test('the owner can decide a candidate proposal while old decisions and duplicate requests are rejected', function () {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    $interview = Interview::factory()->for($application, 'jobApplication')->create();
    $original = $interview->scheduled_at->utc()->format('Y-m-d\TH:i:s.u\Z');
    $alternative = now('Asia/Bangkok')->addDays(5)->setTime(11, 0);
    $payload = ['scheduledAt' => $alternative->toIso8601String(), 'timezone' => 'Asia/Bangkok', 'reason' => 'Available after training.'];
    $createPath = "/api/v1/jobseeker/interviews/{$interview->id}/reschedule-requests";
    $decisionPath = "/api/v1/employer/interviews/{$interview->id}/reschedule-requests";

    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->postJson($createPath, $payload)->assertForbidden();
    Sanctum::actingAs($candidate);
    $first = $this->postJson($createPath, $payload)->assertOk()
        ->assertJsonPath('data.rescheduleProposal.status', 'pending')
        ->assertJsonPath('data.scheduledAt', $original)
        ->json('data.rescheduleProposal.id');
    $this->postJson($createPath, $payload)->assertUnprocessable();
    $this->patchJson("/api/v1/jobseeker/interviews/{$interview->id}/confirm")->assertUnprocessable();
    Notification::assertSentToTimes($employer, InterviewRescheduleProposalNotification::class, 1);

    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->patchJson("{$decisionPath}/{$first}", ['decision' => 'accept'])->assertForbidden();
    Sanctum::actingAs($employer);
    $this->patchJson("{$decisionPath}/{$first}", ['decision' => 'reject'])->assertOk()
        ->assertJsonPath('data.rescheduleProposal.status', 'rejected')
        ->assertJsonPath('data.scheduledAt', $original);
    Notification::assertSentToTimes($candidate, InterviewRescheduleProposalNotification::class, 1);

    Sanctum::actingAs($candidate);
    $second = $this->postJson($createPath, $payload)->assertOk()->json('data.rescheduleProposal.id');
    Sanctum::actingAs($employer);
    $this->patchJson("{$decisionPath}/{$first}", ['decision' => 'accept'])->assertUnprocessable();
    $this->patchJson("{$decisionPath}/{$second}", ['decision' => 'accept'])->assertOk()
        ->assertJsonPath('data.rescheduleProposal.status', 'accepted')
        ->assertJsonPath('data.status', 'scheduled')
        ->assertJsonPath('data.confirmedAt', null)
        ->assertJsonPath('data.scheduledAt', $alternative->utc()->format('Y-m-d\TH:i:s.u\Z'));
    Notification::assertSentToTimes($candidate, InterviewScheduledNotification::class, 1);
});

test('approving a conflicting proposal leaves it pending and preserves the original confirmation', function () {
    Notification::fake();
    [$employer, $candidate, $application] = interviewFixture();
    $interview = Interview::factory()->for($application, 'jobApplication')->create([
        'status' => InterviewStatus::Confirmed,
        'confirmed_at' => now(),
    ]);
    $conflict = now()->addDays(6)->startOfHour();
    Interview::factory()->for($application, 'jobApplication')->create(['scheduled_at' => $conflict]);

    Sanctum::actingAs($candidate);
    $requestId = $this->postJson("/api/v1/jobseeker/interviews/{$interview->id}/reschedule-requests", [
        'scheduledAt' => $conflict->toIso8601String(),
        'timezone' => 'UTC',
    ])->assertOk()->json('data.rescheduleProposal.id');

    Sanctum::actingAs($employer);
    $this->patchJson("/api/v1/employer/interviews/{$interview->id}/reschedule-requests/{$requestId}", [
        'decision' => 'accept',
    ])->assertUnprocessable()->assertJsonPath('message', 'The employer or candidate already has an overlapping interview.');
    expect($interview->refresh()->status)->toBe(InterviewStatus::Confirmed)
        ->and($interview->reschedule_proposal['status'])->toBe('pending');
    Notification::assertNotSentTo($candidate, InterviewScheduledNotification::class);
});

test('a candidate cannot respond after the interview starts', function () {
    [, $candidate, $application] = interviewFixture();
    $interview = Interview::factory()->for($application, 'jobApplication')->create(['scheduled_at' => now()->subMinute()]);
    Sanctum::actingAs($candidate);

    $base = "/api/v1/jobseeker/interviews/{$interview->id}";
    $this->patchJson("{$base}/confirm")->assertUnprocessable();
    $this->patchJson("{$base}/decline")->assertUnprocessable();
    $this->postJson("{$base}/reschedule-requests", [
        'scheduledAt' => now()->addDay()->toIso8601String(),
        'timezone' => 'UTC',
    ])->assertUnprocessable();
    expect($interview->refresh()->status)->toBe(InterviewStatus::Scheduled);
});
