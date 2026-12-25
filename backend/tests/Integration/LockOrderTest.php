<?php

namespace Tests\Integration;

use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Symfony\Component\Process\Process;
use Tests\TestCase;

pest()->extend(TestCase::class);

beforeEach(function () {
    $connection = DB::connection();
    expect(app()->environment('testing'))->toBeTrue()
        ->and($connection->getDriverName())->toBe('mysql')
        ->and($connection->getConfig('host'))->toBe('mysql-concurrency-db')
        ->and($connection->getDatabaseName())->toBe('jobboard_concurrency_test');

    $this->artisan('migrate:fresh')->assertSuccessful();
});

/** @param array<string, mixed> $payload */
function apiProcess(string $uri, string $method, User $user, array $payload = [], array $headers = []): Process
{
    return new Process([PHP_BINARY, base_path('tests/Support/run-api-request.php')], base_path(), timeout: 25, input: json_encode([
        'uri' => "/api/v1/{$uri}", 'method' => $method, 'token' => $user->createToken('lock-order')->plainTextToken,
        'payload' => $payload, 'headers' => $headers,
    ], JSON_THROW_ON_ERROR));
}

/**
 * Hold one row until the process waits for it, then require another row to still be free.
 * NOWAIT fails at once when the process has already locked the row that belongs later in the order.
 */
function expectLockedBefore(Process $process, string $firstTable, int $firstId, string $laterTable, int $laterId): void
{
    try {
        DB::beginTransaction();
        try {
            expect(DB::table($firstTable)->lockForUpdate()->find($firstId, ['id']))->not->toBeNull();
            $process->start();
            $deadline = hrtime(true) + 15_000_000_000;
            while (! DB::selectOne('SELECT 1 AS waiting FROM performance_schema.data_lock_waits WHERE BLOCKING_THREAD_ID = PS_CURRENT_THREAD_ID() LIMIT 1')) {
                if (! $process->isRunning() || hrtime(true) > $deadline) {
                    throw new \RuntimeException("The process never waited for {$firstTable}. ".$process->getOutput().$process->getErrorOutput());
                }
                usleep(25_000);
            }
            expect(DB::table($laterTable)->where('id', $laterId)->lock('for update nowait')->first(['id']))->not->toBeNull();
        } finally {
            DB::rollBack();
        }
        expect($process->wait())->toBe(0, $process->getErrorOutput());
    } finally {
        $process->stop(1);
    }
}

function teamMember(User $owner): User
{
    $member = User::factory()->create(['role' => 'employer']);
    DB::table('recruiting_team_members')->insert([
        'owner_id' => $owner->id, 'member_id' => $member->id, 'invited_email' => $member->email, 'status' => 'active',
        'manage_listings' => true, 'manage_applications' => true, 'created_at' => now(), 'updated_at' => now(),
    ]);

    return $member;
}

function responseStatus(Process $process): int
{
    return json_decode($process->getOutput(), true, flags: JSON_THROW_ON_ERROR)['status'];
}

test('account closure locks applications before the candidate', function () {
    $application = JobApplication::factory()->status(JobApplicationStatus::Rejected)->create();
    $process = apiProcess('jobseeker/account-closure', 'POST', $application->applicant, ['password' => 'password', 'confirmed' => true]);

    expectLockedBefore($process, 'job_applications', $application->id, 'users', $application->applicant_id);

    expect(responseStatus($process))->toBe(200)->and($application->applicant->refresh()->closed_at)->not->toBeNull();
});

test('employer account closure locks applications before the listing and the employer', function (string $table) {
    $application = JobApplication::factory()->status(JobApplicationStatus::Rejected)->create();
    $listing = $application->jobListing;
    $process = apiProcess('employer/account-closure', 'POST', $listing->employer, ['password' => 'password', 'confirmed' => true]);

    expectLockedBefore($process, 'job_applications', $application->id, $table, $table === 'users' ? $listing->employer_id : $listing->id);

    expect(responseStatus($process))->toBe(200)->and($listing->employer->refresh()->closed_at)->not->toBeNull();
})->with(['job_listings', 'users']);

test('a team member write locks the application before the workspace owner', function () {
    $application = JobApplication::factory()->status(JobApplicationStatus::Submitted)->create();
    $owner = $application->jobListing->employer;
    $process = apiProcess("employer/applications/{$application->id}/status", 'PATCH', teamMember($owner), ['status' => 'reviewing'], ['X-Recruiting-Workspace' => (string) $owner->id]);

    expectLockedBefore($process, 'job_applications', $application->id, 'users', $owner->id);

    expect(responseStatus($process))->toBe(200)->and($application->refresh()->status)->toBe(JobApplicationStatus::Reviewing);
});

test('assignment locks the application before the recruiter account', function () {
    $application = JobApplication::factory()->status(JobApplicationStatus::Submitted)->create();
    $owner = $application->jobListing->employer;
    $member = teamMember($owner);
    $process = apiProcess("employer/applications/{$application->id}/assignment", 'PUT', $owner, ['recruiterId' => $member->id]);

    expectLockedBefore($process, 'job_applications', $application->id, 'users', $member->id);

    expect(responseStatus($process))->toBe(200)->and($application->refresh()->assigned_recruiter_id)->toBe($member->id);
});

test('assignment locks the recruiter membership before the application', function () {
    $application = JobApplication::factory()->status(JobApplicationStatus::Submitted)->create();
    $owner = $application->jobListing->employer;
    $member = teamMember($owner);
    $process = apiProcess("employer/applications/{$application->id}/assignment", 'PUT', $owner, ['recruiterId' => $member->id]);

    expectLockedBefore($process, 'recruiting_team_members', (int) DB::table('recruiting_team_members')->value('id'), 'job_applications', $application->id);

    expect(responseStatus($process))->toBe(200);
});

test('a submission locks accounts in id order', function () {
    $applicant = User::factory()->create(['role' => 'jobseeker']);
    $listing = JobListing::factory()->published()->create();
    expect($applicant->id)->toBeLessThan($listing->employer_id);
    $process = apiProcess("job-listings/{$listing->id}/applications", 'POST', $applicant, ['coverLetter' => str_repeat('I build reliable services. ', 5)]);

    expectLockedBefore($process, 'users', $applicant->id, 'users', $listing->employer_id);

    expect(responseStatus($process))->toBe(201);
});

test('a scheduled reassignment locks applications before the owner', function () {
    $application = JobApplication::factory()->status(JobApplicationStatus::Submitted)->create();
    $owner = $application->jobListing->employer;
    $application->forceFill(['assigned_recruiter_id' => teamMember($owner)->id])->save();
    DB::table('assignment_rules')->insert(['employer_id' => $owner->id, 'enabled' => true, 'hours' => 1, 'automatic' => false]);
    DB::table('reassignment_plans')->insert([
        'owner_id' => $owner->id, 'forecast_date' => now('Asia/Bangkok')->toDateString(), 'due_at' => now('UTC')->subHour(),
        'moves' => json_encode([['id' => $application->id]]), 'excluded' => '[]',
    ]);

    expectLockedBefore(new Process([PHP_BINARY, 'artisan', 'applications:run-reassignments'], base_path(), timeout: 25), 'job_applications', $application->id, 'users', $owner->id);

    expect(DB::table('reassignment_plans')->value('status'))->toBe('skipped');
});

test('employers closing at the same moment are all counted', function () {
    $close = static fn (string $reason): Process => apiProcess('employer/account-closure', 'POST', User::factory()->create(['role' => 'employer']), ['password' => 'password', 'confirmed' => true, 'reason' => $reason]);

    // The first round also races to create the row for the month.
    foreach ([4, 8] as $expected) {
        $processes = array_map($close, ['other', 'other', 'other', 'other']);
        array_walk($processes, static fn (Process $process) => $process->start());
        foreach ($processes as $process) {
            expect($process->wait())->toBe(0, $process->getErrorOutput())->and(responseStatus($process))->toBe(200);
        }
        expect((int) DB::table('employer_closure_totals')->sole()->accounts)->toBe($expected);
    }
});
