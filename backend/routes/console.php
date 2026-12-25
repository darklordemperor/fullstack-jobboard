<?php

use App\Application\Admin\UseCases\RecordScheduledTaskRun;
use App\Application\Interviews\UseCases\SendInterviewReminders;
use App\Application\JobListings\UseCases\CloseExpiredJobListings;
use App\Application\JobListings\UseCases\SendSavedJobSearchDigests;
use App\Domain\Admin\Enums\MonitoredScheduledTask;
use App\Domain\Admin\Repositories\OperationsRepository;
use App\Infrastructure\Auth\TwoFactorAuthentication;
use App\Infrastructure\Notifications\PushReminders;
use App\Infrastructure\Persistence\Eloquent\AssignmentEscalation;
use App\Infrastructure\Persistence\Eloquent\CandidateProgress;
use App\Infrastructure\Persistence\Eloquent\DeadlineReminders;
use App\Infrastructure\Persistence\Eloquent\EloquentCompanyProfileRepository;
use App\Infrastructure\Persistence\Eloquent\MaintenanceOperations;
use App\Infrastructure\Persistence\Eloquent\RecruitingSlaReminders;
use App\Infrastructure\Persistence\Eloquent\ScheduledReassignments;
use App\Infrastructure\Persistence\Eloquent\TalentInvitations;
use App\Infrastructure\Queue\StagingQueueProbe;
use App\Infrastructure\Storage\ClamAvScanner;
use App\Infrastructure\Storage\CompanyLogoImages;
use App\Infrastructure\Storage\PrivateFileScans;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Str;
use Psr\Clock\ClockInterface;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command(MonitoredScheduledTask::SavedSearchDigest->value.' {--scheduled}', function (SendSavedJobSearchDigests $digests, RecordScheduledTaskRun $runs): int {
    $scheduled = (bool) $this->option('scheduled');
    $result = $runs->execute(MonitoredScheduledTask::SavedSearchDigest, static function (DateTimeImmutable $at) use ($digests, $scheduled): array {
        $delivery = $digests->execute(report(...), cutoff: $at, scheduled: $scheduled);

        return ['processed' => $delivery['sent'], 'failed' => $delivery['failed'], 'failedSearchIds' => $delivery['failedSearchIds']];
    });
    $this->info("Saved search digests sent {$result['processed']}, failed {$result['failed']}.");

    return $result['failed'] === 0 ? 0 : 1;
})->purpose('Send in-app digests for opted-in saved job searches');

Schedule::command(MonitoredScheduledTask::SavedSearchDigest->value, ['--scheduled'])
    ->everyMinute()
    ->timezone(SendSavedJobSearchDigests::TIME_ZONE)
    ->withoutOverlapping(60);

Artisan::command(MonitoredScheduledTask::CloseExpiredListings->value, function (CloseExpiredJobListings $closeExpired, RecordScheduledTaskRun $runs): void {
    $result = $runs->execute(MonitoredScheduledTask::CloseExpiredListings, static fn (): array => [
        'processed' => $closeExpired->execute(), 'failed' => 0,
    ]);
    $this->info("Closed {$result['processed']} listings past their application deadline.");
})->purpose('Close expired job listings using the Thailand application calendar');

Schedule::command(MonitoredScheduledTask::CloseExpiredListings->value)->everyMinute()->withoutOverlapping(5);

Artisan::command(MonitoredScheduledTask::InterviewReminders->value, function (SendInterviewReminders $reminders, RecordScheduledTaskRun $runs): int {
    $result = $runs->execute(MonitoredScheduledTask::InterviewReminders, static function () use ($reminders): array {
        $delivery = $reminders->execute(report(...));

        return ['processed' => $delivery['sent'], 'failed' => $delivery['failed']];
    });
    $this->info("Interview reminders sent for {$result['processed']} appointments, failed {$result['failed']}.");

    return $result['failed'] === 0 ? 0 : 1;
})->purpose('Send both participants an in-app reminder for interviews starting within an hour');

Schedule::command(MonitoredScheduledTask::InterviewReminders->value)->everyMinute()->withoutOverlapping(5);

Artisan::command(MonitoredScheduledTask::OnboardingReminders->value, function (MaintenanceOperations $maintenance, RecordScheduledTaskRun $runs): int {
    $task = MonitoredScheduledTask::OnboardingReminders;
    $result = $runs->execute($task, static fn (DateTimeImmutable $now): array => $maintenance->run($task, $now));
    $this->info(sprintf('Sent %d onboarding task reminders.', $result['processed']));

    return (int) ($result['failed'] > 0);
})->purpose('Remind the responsible person about an incomplete onboarding task');

Schedule::command('onboarding:send-reminders')->dailyAt('08:15')->timezone('Asia/Bangkok')->withoutOverlapping(60);

Artisan::command(MonitoredScheduledTask::ResumePurge->value, function (MaintenanceOperations $maintenance, RecordScheduledTaskRun $runs): int {
    $task = MonitoredScheduledTask::ResumePurge;
    $result = $runs->execute($task, static fn (DateTimeImmutable $now): array => $maintenance->run($task, $now));
    $this->info(sprintf('Removed %d queued resumes. Failed %d. Still queued %d.', $result['processed'], $result['failed'], DB::table('candidate_resume_purges')->count()));

    return (int) ($result['failed'] > 0);
})->purpose('Purge resume files queued by closed candidate accounts');

Schedule::command(MonitoredScheduledTask::ResumePurge->value)->everyFiveMinutes()->withoutOverlapping(15);

Artisan::command('files:scan-private', function (PrivateFileScans $files, ClamAvScanner $scanner, RecordScheduledTaskRun $runs): void {
    $result = $runs->execute(MonitoredScheduledTask::PrivateScans, static function () use ($files, $scanner): array {
        $failed = 0;

        return ['processed' => $files->scanPending($scanner, $failed), 'failed' => $failed];
    });
    $this->info(sprintf('Updated %d private file scan results.', $result['processed']));
})->purpose('Scan quarantined PDF uploads');

Schedule::command('files:scan-private')->everyMinute()->withoutOverlapping(10);

Artisan::command('applications:send-sla-reminders', function (RecruitingSlaReminders $reminders, AssignmentEscalation $escalation, RecordScheduledTaskRun $runs): void {
    $result = $runs->execute(MonitoredScheduledTask::StageReminders, static fn ($at) => [
        'processed' => $escalation->run(CarbonImmutable::instance($at)) + $reminders->send(CarbonImmutable::instance($at)), 'failed' => 0,
    ]);
    $this->info(sprintf('Sent %d recruiting SLA reminders.', $result['processed']));
})->purpose('Notify assigned recruiters of upcoming and missed application deadlines');

Schedule::command('applications:send-sla-reminders')->hourly()->withoutOverlapping(15);

Artisan::command('jobs:deadline-reminders', function (DeadlineReminders $reminders, RecordScheduledTaskRun $runs): void {
    $runs->execute(MonitoredScheduledTask::Deadlines, static fn ($at) => [
        'processed' => $reminders->send(CarbonImmutable::instance($at)), 'failed' => 0,
    ]);
});
Schedule::command('jobs:deadline-reminders')->everyFiveMinutes()->withoutOverlapping(15);

Artisan::command('auth:reset-two-factor {email}', function (TwoFactorAuthentication $twoFactor): int {
    $user = User::query()->firstWhere('email', Str::lower(trim((string) $this->argument('email'))));
    if ($user === null || ! $twoFactor->disable($user->id)) {
        $this->error('No account with that email uses two-factor sign-in.');

        return 1;
    }
    Log::warning('Two-factor sign-in was reset from the command line.', ['user_id' => $user->id]);
    $this->info('Two-factor sign-in is off for this account. The password still works.');

    return 0;
})->purpose('Turn off two-factor sign-in for someone who lost their phone and recovery codes');

Artisan::command('logos:shrink', function (EloquentCompanyProfileRepository $profiles, CompanyLogoImages $images): void {
    $result = $profiles->shrinkStoredLogos($images);
    $this->info(sprintf('Shrunk %d logos and saved %d KB. %d were already small. %d could not be read and were kept.',
        $result['shrunk'], intdiv($result['savedBytes'], 1000), $result['unchanged'], $result['unreadable']));
})->purpose('Resize and compress company logos uploaded before this was done on upload');

Artisan::command('push:key', function (): void {
    $this->line('PUSH_PRIVATE_KEY='.PushReminders::newPrivateKey());
    $this->comment('Add this line to the settings of the API and the queue worker. Changing it later turns notifications off on every device until its owner opens the site again.');
})->purpose('Create the key for notifications on phones and computers');

// A new staging database has no accounts, so the release check could not sign in.
Artisan::command('staging:ensure-candidate', function (): int {
    if (! app()->environment('staging')) {
        $this->error('This command requires the staging environment.');

        return 1;
    }
    $email = (string) getenv('STAGING_CANDIDATE_EMAIL');
    $password = (string) getenv('STAGING_CANDIDATE_PASSWORD');
    if (! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 12) {
        $this->error('Set STAGING_CANDIDATE_EMAIL, and STAGING_CANDIDATE_PASSWORD with at least 12 characters.');

        return 1;
    }
    $candidate = User::query()->firstWhere('email', $email);
    if ($candidate === null) {
        $candidate = new User(['name' => 'Release check', 'email' => $email, 'password' => $password, 'role' => 'jobseeker']);
        $candidate->forceFill(['email_verified_at' => now()])->save();
        $this->info('Created the staging candidate.');
    } elseif ($candidate->role !== 'jobseeker') {
        $this->error('The staging candidate email belongs to another type of account.');

        return 1;
    }

    return 0;
})->purpose('Create the account that release checks sign in with, when it is missing');

Artisan::command('staging:verify-background', function (): int {
    if (! app()->environment('staging')) {
        $this->error('This command requires the staging environment.');

        return 1;
    }
    $start = now('UTC');
    $key = 'staging-probe:'.Str::uuid();
    StagingQueueProbe::dispatch($key)->onConnection('redis');
    for ($attempt = 0; $attempt < 45; $attempt++) {
        if (Cache::get($key) && DB::table('scheduled_task_runs')
            ->where('command', MonitoredScheduledTask::CloseExpiredListings->value)->where('status', 'succeeded')
            ->where('started_at', '>=', $start)->exists()) {
            Cache::forget($key);
            $this->info('The Redis worker and scheduler both processed staging checks.');

            return 0;
        }
        sleep(2);
    }
    $this->error('Staging background processing did not complete in time.');

    return 1;
})->purpose('Verify that the staging Redis worker and scheduler handle live work');

Schedule::call(static function (OperationsRepository $operations, ClockInterface $clock): void {
    $operations->pruneBefore($clock->now()->modify('-30 days'));
})->name('prune-scheduled-task-runs')->dailyAt('03:30')->withoutOverlapping(15);

Artisan::command('applications:run-reassignments', function (ScheduledReassignments $plans): void {
    $plans->run();
});

Schedule::command('applications:run-reassignments')->everyMinute()->withoutOverlapping(10);

Artisan::command('invitations:warm-totals', function (TalentInvitations $invitations): void {
    $this->info(sprintf('Refreshed invitation totals for %d large workspaces.', $invitations->warmTotals()));
})->purpose('Refresh cached invitation totals for large workspaces');

Schedule::command('invitations:warm-totals')->everyFiveMinutes()->withoutOverlapping(15);

Schedule::call(fn () => app(CandidateProgress::class)->summaries())->name('weekly-goals')->weeklyOn(1, '09:00')->timezone('Asia/Bangkok')->withoutOverlapping();
Schedule::call(fn () => DB::table('talent_memberships')->where('expires_at', '<=', now('UTC'))->delete())->name('expire-talent')->hourly()->withoutOverlapping();
