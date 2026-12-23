<?php

use App\Application\Admin\UseCases\RecordScheduledTaskRun;
use App\Application\Admin\UseCases\RetrySavedSearchDigests;
use App\Application\JobListings\Contracts\SavedJobSearchDigestNotifier;
use App\Domain\Admin\Enums\MonitoredScheduledTask;
use App\Domain\Admin\Repositories\OperationsRepository;
use App\Domain\JobListings\Entities\SavedJobSearch;
use App\Domain\JobListings\Repositories\SavedJobSearchRepository;
use App\Infrastructure\Queue\RetrySavedSearchDigestsJob;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

test('only admins see scheduler results and safe metadata about failed queue jobs', function () {
    $path = '/api/v1/admin/operations';
    $uuid = Str::uuid()->toString();
    app('queue.failer')->log('redis', 'notifications', json_encode(['uuid' => $uuid, 'data' => 'private-payload']), new RuntimeException('private-exception'));

    $this->artisan('jobs:close-expired')->assertSuccessful();
    $this->artisan('interviews:send-reminders')->assertSuccessful();
    expect(fn () => app(RecordScheduledTaskRun::class)->execute(
        MonitoredScheduledTask::InterviewReminders,
        static fn () => throw new RuntimeException('private-scheduler-exception'),
    ))->toThrow(RuntimeException::class, 'private-scheduler-exception');

    $this->getJson($path)->assertUnauthorized();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($path)->assertForbidden();
    Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    $this->getJson($path)->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonCount(0, 'data.tasks.0.runs')
        ->assertJsonPath('data.tasks.1.runs.0.status', 'succeeded')
        ->assertJsonPath('data.tasks.1.runs.0.processed', 0)
        ->assertJsonPath('data.tasks.2.runs.0.status', 'failed')
        ->assertJsonPath('data.tasks.2.runs.0.failed', null)
        ->assertJsonPath('data.tasks.2.runs.1.status', 'succeeded')
        ->assertJsonPath('data.failedQueue.total', 1)
        ->assertJsonPath('data.failedQueue.items.0.uuid', $uuid)
        ->assertJsonPath('data.failedQueue.items.0.queue', 'notifications')
        ->assertDontSee('private-payload')
        ->assertDontSee('private-exception')
        ->assertDontSee('private-scheduler-exception');

    config(['queue.failed.driver' => 'null']);
    $this->getJson($path)->assertOk()->assertJsonPath('data.failedQueue', null);
});

test('an admin retry uses the failed scope once, records its actor and skips a paused search', function () {
    $start = new DateTimeImmutable('2026-09-04T00:00:00Z');
    $scheduledAt = $start->modify('+1 hour');
    $retryAt = $scheduledAt->modify('+1 day');
    $this->travelTo($scheduledAt);
    $searches = app(SavedJobSearchRepository::class);
    $successful = $searches->create(User::factory()->create(['role' => 'jobseeker'])->id, 'Already delivered', [], $start);
    $failed = $searches->create(User::factory()->create(['role' => 'jobseeker'])->id, 'Failed', [], $start);
    $paused = $searches->create(User::factory()->create(['role' => 'jobseeker'])->id, 'Paused after failure', [], $start);
    $originalJob = JobListing::factory()->published()->create(['published_at' => $start->modify('+30 minutes')]);
    $admin = User::factory()->create(['role' => 'admin']);
    $otherAdmin = User::factory()->create(['role' => 'admin']);
    $owner = User::factory()->create(['role' => 'employer']);
    $path = '/api/v1/admin/operations';
    Exceptions::fake();
    Bus::fake([RetrySavedSearchDigestsJob::class]);

    $notifier = app(SavedJobSearchDigestNotifier::class);
    $mock = Mockery::mock(SavedJobSearchDigestNotifier::class);
    $mock->shouldReceive('notify')->times(3)->andReturnUsing(function (SavedJobSearch $search, string $notificationId, int $count, array $titles) use ($successful, $notifier): void {
        if ($search->id !== $successful->id) {
            throw new RuntimeException('Synthetic channel failure');
        }
        $notifier->notify($search, $notificationId, $count, $titles);
    });
    $this->instance(SavedJobSearchDigestNotifier::class, $mock);
    $this->artisan('jobs:saved-search-digests')->expectsOutput('Saved search digests sent 1, failed 2.')->assertFailed();
    $this->app->forgetInstance(SavedJobSearchDigestNotifier::class);

    $this->getJson($path)->assertUnauthorized();
    Sanctum::actingAs($admin);
    $source = $this->getJson($path)->assertOk()
        ->assertJsonPath('data.tasks.0.runs.0.canRetry', true)
        ->assertJsonMissingPath('data.tasks.0.runs.0.digestSearchIds')
        ->json('data.tasks.0.runs.0.id');
    $action = fn (int $id): string => "{$path}/digest-runs/{$id}/retry";
    Sanctum::actingAs($owner);
    $this->postJson($action($source))->assertForbidden();

    Sanctum::actingAs($admin);
    $operations = app(OperationsRepository::class);
    $other = $operations->start(MonitoredScheduledTask::InterviewReminders, $scheduledAt);
    $operations->finish($other, $scheduledAt, 0, 1);
    $this->postJson($action($other))->assertUnprocessable();
    $legacy = $operations->start(MonitoredScheduledTask::SavedSearchDigest, $scheduledAt);
    $operations->finish($legacy, $scheduledAt, 0, 1);
    $this->postJson($action($legacy))->assertUnprocessable();

    $this->travelTo($retryAt);
    $searches->updateDigest($paused->id, $paused->userId, false, $retryAt);
    $laterJob = JobListing::factory()->published()->create(['published_at' => $scheduledAt->modify('+30 minutes')]);
    $retry = $this->postJson($action($source))->assertAccepted()->json('data.runId');
    Sanctum::actingAs($otherAdmin);
    $this->postJson($action($source))->assertAccepted()->assertJsonPath('data.runId', $retry);
    Bus::assertDispatched(RetrySavedSearchDigestsJob::class, 2);

    $jobs = Bus::dispatched(RetrySavedSearchDigestsJob::class);
    $jobs->each(fn (RetrySavedSearchDigestsJob $job) => $job->handle(app(RetrySavedSearchDigests::class)));
    $this->postJson($action($source))->assertAccepted()->assertJsonPath('data.runId', $retry);
    $this->postJson($action($retry))->assertUnprocessable();
    $auditDay = $retryAt->format('Y-m-d');
    $this->getJson("/api/v1/admin/audit-entries?action=digest_retry_requested&actorId={$admin->id}&from={$auditDay}&to={$auditDay}")
        ->assertOk()
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.items.0.actor.userId', $admin->id);
    $this->getJson("/api/v1/admin/audit-entries?action=digest_retry_requested&actorId={$otherAdmin->id}")
        ->assertOk()->assertJsonPath('data.pagination.total', 0);
    Bus::assertDispatched(RetrySavedSearchDigestsJob::class, 2);
    $this->getJson($path)->assertOk()
        ->assertJsonPath('data.tasks.0.runs.0.id', $retry)
        ->assertJsonPath('data.tasks.0.runs.0.retryOfId', $source)
        ->assertJsonPath('data.tasks.0.runs.0.requestedBy.id', $admin->id)
        ->assertJsonPath('data.tasks.0.runs.0.requestedBy.name', $admin->name)
        ->assertJsonPath('data.tasks.0.runs.0.status', 'succeeded')
        ->assertJsonPath('data.tasks.0.runs.0.processed', 1)
        ->assertJsonPath('data.tasks.0.runs.0.skipped', 1)
        ->assertJsonPath('data.tasks.0.runs.2.retryRunId', $retry)
        ->assertJsonPath('data.tasks.0.runs.2.canRetry', false);
    $this->assertDatabaseCount('notifications', 2);
    $this->assertDatabaseCount('saved_job_search_deliveries', 2);
    $this->assertDatabaseHas('saved_job_search_deliveries', ['saved_job_search_id' => $failed->id, 'job_listing_id' => $originalJob->id]);
    $this->assertDatabaseMissing('saved_job_search_deliveries', ['job_listing_id' => $laterJob->id]);
    $this->assertDatabaseMissing('saved_job_search_deliveries', ['saved_job_search_id' => $paused->id]);
});
