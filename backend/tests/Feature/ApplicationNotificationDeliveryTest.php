<?php

use App\Infrastructure\Notifications\IdempotentApplicationMailChannel;
use App\Models\User;
use App\Notifications\InterviewRescheduleProposalNotification;
use App\Notifications\InterviewScheduledNotification;
use App\Notifications\InterviewStatusChangedNotification;
use App\Notifications\JobApplicationStatusChangedNotification;
use App\Notifications\JobApplicationWithdrawnNotification;
use App\Notifications\JobOfferNotification;
use App\Notifications\NewJobApplicationNotification;
use Illuminate\Notifications\Channels\MailChannel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Symfony\Component\Mailer\Exception\TransportException;

test('application notifications use the same role-scoped application link in-app and in mail', function () {
    config(['app.frontend_url' => 'https://board.example/']);
    $employer = User::factory()->make(['role' => 'employer']);
    $candidate = User::factory()->make(['role' => 'jobseeker']);
    $cases = [
        [new NewJobApplicationNotification('Candidate', 'Engineer', 42), $employer, '/employer/applications/42'],
        [new JobApplicationWithdrawnNotification('Candidate', 'Engineer', 42), $employer, '/employer/applications/42'],
        [new JobApplicationStatusChangedNotification('Engineer', 'shortlisted', 42), $candidate, '/jobseeker/applications/42'],
        [new JobOfferNotification('Job offer received', 'Your offer is ready.', '/jobseeker/applications/42'), $candidate, '/jobseeker/applications/42'],
        [new InterviewScheduledNotification('Engineer', new DateTimeImmutable('2026-12-04T09:00:00Z'), 'UTC', 'Meeting room', applicationId: 42), $candidate, '/jobseeker/applications/42'],
        [new InterviewStatusChangedNotification('Engineer', 'Employer', 'cancelled', applicationId: 42), $candidate, '/jobseeker/applications/42'],
        [new InterviewStatusChangedNotification('Engineer', 'Candidate', 'confirmed', applicationId: 42), $employer, '/employer/applications/42'],
        [new InterviewRescheduleProposalNotification('Engineer', requested: true, applicationId: 42), $employer, '/employer/applications/42'],
        [new InterviewRescheduleProposalNotification('Engineer', requested: false, applicationId: 42), $candidate, '/jobseeker/applications/42'],
    ];

    foreach ($cases as [$notification, $recipient, $path]) {
        expect($notification->toArray($recipient)['url'])->toBe($path)
            ->and($notification->toMail($recipient)->actionUrl)->toBe('https://board.example'.$path);
    }

    $legacy = new JobApplicationStatusChangedNotification('Engineer', 'shortlisted');
    expect($legacy->toArray($candidate)['url'])->toBe('/jobseeker/applications');
});

test('replaying an in-app delivery preserves the persisted notification and read time', function () {
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $notification = new JobOfferNotification('Job offer received', 'Your offer is ready.', '/jobseeker/applications/42');
    $notification->id = (string) Str::uuid();
    Notification::sendNow($candidate, $notification, ['database']);
    $saved = $candidate->notifications()->firstOrFail();
    $saved->markAsRead();
    $readAt = $saved->refresh()->read_at->toISOString();
    $this->travel(1)->minute();

    Notification::sendNow($candidate, $notification, ['database']);

    expect($candidate->notifications()->count())->toBe(1)
        ->and($saved->refresh()->read_at->toISOString())->toBe($readAt)
        ->and($saved->data['url'])->toBe('/jobseeker/applications/42');
});

test('failed mail can be inspected and retried by queue UUID without repeating the in-app channel', function () {
    config(['queue.default' => 'database', 'queue.failed.driver' => 'database-uuids']);
    Log::spy();
    $candidate = User::factory()->create(['role' => 'jobseeker', 'email_offers' => true]);
    $mail = $this->mock(MailChannel::class);
    $mail->shouldReceive('send')->once()->ordered()->andThrow(new TransportException('Test mail delivery failure'));
    $mail->shouldReceive('send')->once()->ordered()->withArgs(fn ($recipient, $notice) => $recipient->is($candidate)
        && $notice->toMail($recipient)->actionUrl === 'http://localhost:3000/jobseeker/applications/42')->andReturnNull();
    config(['app.frontend_url' => 'http://localhost:3000']);

    $candidate->notify(new JobOfferNotification('Job offer received', 'Your offer is ready.', '/jobseeker/applications/42'));
    expect(DB::table('jobs')->count())->toBe(2);
    $workerOptions = ['connection' => 'database', '--stop-when-empty' => true, '--tries' => 1, '--force' => true];
    $this->artisan('queue:work', $workerOptions)->assertExitCode(0);
    $failed = DB::table('failed_jobs')->sole();
    Log::shouldHaveReceived('warning')->once()->with('notification.delivery_failed', [
        'uuid' => $failed->uuid,
        'notification' => JobOfferNotification::class,
        'connection' => 'database',
        'queue' => 'default',
        'exception' => TransportException::class,
    ]);
    $this->artisan('queue:failed')->expectsOutputToContain($failed->uuid)->assertExitCode(0);
    $saved = $candidate->notifications()->sole();
    $saved->markAsRead();

    $this->artisan('queue:retry', ['id' => [$failed->uuid]])->assertExitCode(0);
    $this->artisan('queue:work', $workerOptions)->assertExitCode(0);
    expect(DB::table('failed_jobs')->count())->toBe(0)
        ->and(DB::table('jobs')->count())->toBe(0)
        ->and($candidate->notifications()->count())->toBe(1)
        ->and($saved->refresh()->read())->toBeTrue();
});

test('interview and offer mail respects current preferences and skips a previously delivered notification', function () {
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $offer = new JobOfferNotification('Job offer', 'Your offer is ready.', '/jobseeker/applications/42');
    $offer->id = (string) Str::uuid();
    $interview = new InterviewScheduledNotification('Engineer', new DateTimeImmutable, 'UTC', 'Meeting room');
    $interview->id = (string) Str::uuid();
    $mail = $this->mock(MailChannel::class);
    $mail->shouldReceive('send')->once()->with($candidate, $offer);
    $channel = app(IdempotentApplicationMailChannel::class);

    expect($offer->via($candidate))->toBe(['database']);
    $channel->send($candidate, $offer);
    $candidate->forceFill(['email_offers' => true])->save();
    expect($offer->via($candidate))->toContain(IdempotentApplicationMailChannel::class);
    $channel->send($candidate, $offer);
    $channel->send($candidate, $offer);
    $channel->send($candidate, $interview);

    $this->assertDatabaseCount('notification_mail_receipts', 1);
});

test('an account language is used for interview and offer notifications and email copy', function () {
    $candidate = User::factory()->create(['locale' => 'th']);
    $notice = new InterviewScheduledNotification('Platform Engineer', new DateTimeImmutable('2026-12-07T09:00:00Z'), 'Asia/Bangkok', 'Remote');
    $offer = new JobOfferNotification('Job offer received', 'You received a job offer for :job.', '/jobseeker/applications/42', ['job' => 'Platform Engineer']);

    expect($notice->toArray($candidate)['title'])->toBe('คำเชิญสัมภาษณ์')
        ->and($notice->toMail($candidate)->subject)->toBe('คำเชิญสัมภาษณ์ สำหรับตำแหน่ง Platform Engineer')
        ->and($offer->toMail($candidate)->subject)->toBe('ได้รับข้อเสนองาน')
        ->and($offer->toArray($candidate)['message'])->toBe('คุณได้รับข้อเสนองานสำหรับตำแหน่ง Platform Engineer');
});
