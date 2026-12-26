<?php

use App\Infrastructure\Notifications\IdempotentApplicationMailChannel;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\DeadlineNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->travelTo('2026-12-26 03:00:00');
    Notification::fake();
    $this->employer = User::factory()->create(['role' => 'employer', 'email_deadlines' => true]);
    $this->job = JobListing::factory()->for($this->employer, 'employer')->create([
        'status' => 'published', 'published_at' => now()->subDays(30), 'application_deadline' => null, 'title' => 'Night porter',
    ]);
    $this->ask = fn () => $this->artisan('jobs:deadline-reminders')->assertSuccessful();
    $this->check = fn () => $this->actingAs($this->employer)->getJson('/api/v1/employer/job-listings')->assertOk()->json('data.items.0.openCheck');
});

it('asks the employer once and never closes the job', function (): void {
    JobListing::factory()->for($this->employer, 'employer')->create(['updated_at' => now()->addMinute()]);
    ($this->ask)();
    ($this->ask)();

    Notification::assertSentToTimes($this->employer, DeadlineNotification::class, 1);
    Notification::assertSentTo($this->employer, DeadlineNotification::class, fn ($notice, $channels) => $channels === [IdempotentApplicationMailChannel::class, 'database']
        && $notice->toArray($this->employer)['type'] === 'job_still_open' && $notice->message === 'Night porter');
    expect(($this->check)())->toBe('waiting');

    $this->travel(14)->days();
    ($this->ask)();
    expect(($this->check)())->toBe('unanswered')->and($this->job->refresh()->status->value)->toBe('published');
    Notification::assertSentToTimes($this->employer, DeadlineNotification::class, 1);
});

it('leaves out jobs that need no answer', function (array $changes): void {
    $this->job->update($changes);
    ($this->ask)();
    Notification::assertNothingSent();
    expect(($this->check)())->toBeNull();
})->with([
    'younger than 30 days' => [['published_at' => '2026-11-26 03:00:01']],
    'with a closing date' => [['application_deadline' => '2027-02-01']],
    'draft' => [['status' => 'draft']],
    'closed' => [['status' => 'closed']],
]);

it('asks again 30 days after the employer keeps the job open', function (): void {
    ($this->ask)();
    $this->actingAs($this->employer)->postJson("/api/v1/employer/job-listings/{$this->job->id}/keep-open")->assertOk();
    expect(($this->check)())->toBeNull();

    $this->travel(29)->days();
    ($this->ask)();
    Notification::assertSentToTimes($this->employer, DeadlineNotification::class, 1);

    $this->travel(1)->days();
    ($this->ask)();
    Notification::assertSentToTimes($this->employer, DeadlineNotification::class, 2);
});

it('takes a closing date as an answer', function (): void {
    ($this->ask)();
    $payload = ['title' => 'Night porter', 'description' => str_repeat('Welcome late guests. ', 5), 'location' => 'Bangkok',
        'employmentType' => 'full_time', 'category' => 'Hospitality', 'salaryMinimum' => 20000, 'salaryMaximum' => 25000];
    $url = "/api/v1/employer/job-listings/{$this->job->id}";
    $this->actingAs($this->employer)->putJson($url, $payload + ['applicationDeadline' => '2027-01-31'])->assertOk();
    $this->actingAs($this->employer)->putJson($url, $payload + ['applicationDeadline' => null])->assertOk();

    // Removing the date later starts with a new question, not with the old label.
    $this->travel(20)->days();
    expect(($this->check)())->toBeNull();
    ($this->ask)();
    expect(($this->check)())->toBe('waiting');
});

it('still shows the question when the employer turned these messages off', function (): void {
    $this->employer->forceFill(['email_deadlines' => false, 'in_app_deadlines' => false])->save();
    ($this->ask)();
    Notification::assertNothingSent();
    expect(($this->check)())->toBe('waiting');
});

it('drops a message that was answered before it left the queue', function (): void {
    ($this->ask)();
    $notice = Notification::sent($this->employer, DeadlineNotification::class)->first();
    expect($notice->shouldSend($this->employer, 'mail'))->toBeTrue();
    $this->actingAs($this->employer)->postJson("/api/v1/employer/job-listings/{$this->job->id}/keep-open")->assertOk();
    expect($notice->shouldSend($this->employer, 'mail'))->toBeFalse();
});

it('lets only the owner keep an open job without a closing date', function (): void {
    $url = "/api/v1/employer/job-listings/{$this->job->id}/keep-open";
    $this->actingAs(User::factory()->create(['role' => 'employer']))->postJson($url)->assertForbidden();
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->postJson($url)->assertForbidden();
    $this->job->update(['application_deadline' => '2027-02-01']);
    $this->actingAs($this->employer)->postJson($url)->assertUnprocessable();
});
