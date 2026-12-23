<?php

namespace Tests\Integration;

use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Enums\JobOfferStatus;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Infrastructure\Auth\TimeBasedCode;
use App\Infrastructure\Auth\TwoFactorAuthentication;
use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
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

/**
 * @param  list<array{uri: string, method: string, token: string, payload?: array<string, mixed>, headers?: array<string, string>}>  $requests
 * @return list<array{status: int, body: array<string, mixed>}>
 */
function competingApiRequests(string $table, int $id, array $requests, string $key = 'id'): array
{
    $workers = array_map(
        fn (array $request): Process => new Process(
            [PHP_BINARY, base_path('tests/Support/run-api-request.php')],
            base_path(),
            input: json_encode($request, JSON_THROW_ON_ERROR),
            timeout: 25,
        ),
        $requests,
    );

    try {
        DB::beginTransaction();

        try {
            expect(DB::table($table)->where($key, $id)->lockForUpdate()->first([$key]))->not->toBeNull();
            foreach ($workers as $worker) {
                $worker->start();
            }

            // InnoDB may queue the second request behind the first request instead of the lock holder.
            $deadline = hrtime(true) + 10_000_000_000;
            do {
                $waiting = (int) DB::selectOne('
                    WITH RECURSIVE waiting_threads (thread_id) AS (
                        SELECT REQUESTING_THREAD_ID
                        FROM performance_schema.data_lock_waits
                        WHERE BLOCKING_THREAD_ID = PS_CURRENT_THREAD_ID()
                        UNION DISTINCT
                        SELECT waits.REQUESTING_THREAD_ID
                        FROM performance_schema.data_lock_waits AS waits
                        JOIN waiting_threads AS blocked ON waits.BLOCKING_THREAD_ID = blocked.thread_id
                    )
                    SELECT COUNT(*) AS waiting FROM waiting_threads
                ')->waiting;
                if ($waiting === count($workers)) {
                    break;
                }
                foreach ($workers as $worker) {
                    if (! $worker->isRunning()) {
                        throw new RuntimeException("A request finished before both reached the {$table} row lock. "
                            .$worker->getOutput().$worker->getErrorOutput());
                    }
                }
                usleep(25_000);
            } while (hrtime(true) < $deadline);

            expect($waiting)->toBe(count($workers), "Both requests must be blocked behind the {$table} row lock.");
        } finally {
            DB::rollBack();
        }

        return array_map(function (Process $worker): array {
            expect($worker->wait())->toBe(0, $worker->getErrorOutput());

            return json_decode($worker->getOutput(), true, flags: JSON_THROW_ON_ERROR);
        }, $workers);
    } finally {
        foreach ($workers as $worker) {
            if ($worker->isRunning()) {
                $worker->stop(1);
            }
        }
    }
}

test('two shortlisted candidates racing for the last published time produce one interview', function () {
    $a = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $b = JobApplication::factory()->for($a->jobListing)->status(JobApplicationStatus::Shortlisted)->create();
    Sanctum::actingAs($a->jobListing->employer);
    $choice = $this->postJson("/api/v1/job-applications/{$a->id}/times", ['times' => [now()->addDay()->toIso8601String()], 'minutes' => 30, 'location' => 'Video'])->assertOk()->json('data.0.id');
    $requests = array_map(fn ($app) => ['uri' => "/api/v1/job-applications/{$app->id}/times/{$choice}", 'method' => 'POST', 'token' => $app->applicant->createToken('book')->plainTextToken], [$a, $b]);
    $results = competingApiRequests('interview_choices', $choice, $requests);
    expect(collect($results)->pluck('status')->sort()->values()->all())->toBe([200, 409]);
    $this->assertDatabaseCount('interviews', 1);
    $this->assertDatabaseHas('interview_choices', ['id' => $choice, 'interview_id' => Interview::firstOrFail()->id]);
});

test('parallel approval requests send one offer', function () {
    $app = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $owner = $app->jobListing->employer;
    Sanctum::actingAs($owner);
    $path = "/api/v1/employer/applications/{$app->id}/approval";
    $this->postJson($path, ['terms' => 'Approved terms'])->assertOk();
    $id = $this->getJson($path)->json('data.review.id');
    $request = ['uri' => $path.'/'.$id, 'method' => 'POST', 'token' => $owner->createToken('approve')->plainTextToken, 'payload' => ['decision' => 'approve']];
    $results = competingApiRequests('offer_approvals', $id, [$request, $request]);
    expect(array_column($results, 'status'))->toBe([200, 200]);
    $this->assertDatabaseCount('job_offers', 1);
});

test('accepting an offer and withdrawing the same application cannot both commit', function () {
    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $interview = Interview::factory()->for($application)->create();
    $candidate = $application->applicant;
    $path = "/api/v1/jobseeker/applications/{$application->id}";

    Sanctum::actingAs($application->jobListing->employer);
    $offerId = $this->postJson("/api/v1/employer/applications/{$application->id}/offers", ['terms' => 'Proposed starting date.'])
        ->assertCreated()->json('data.offer.id');

    [$accept, $withdraw] = competingApiRequests('job_applications', $application->id, [
        ['uri' => "{$path}/offers/{$offerId}", 'method' => 'PATCH', 'token' => $candidate->createToken('accept')->plainTextToken, 'payload' => ['decision' => 'accept']],
        ['uri' => "{$path}/withdraw", 'method' => 'PATCH', 'token' => $candidate->createToken('withdraw')->plainTextToken],
    ]);

    $accepted = $accept['status'] === 200;
    expect($accept['status'])->toBe($accepted ? 200 : 422)
        ->and($withdraw['status'])->toBe($accepted ? 422 : 200)
        ->and($accepted ? $withdraw['body']['errors']['status'] : $accept['body']['errors']['offer'])->not->toBeEmpty()
        ->and($application->refresh()->status)->toBe($accepted ? JobApplicationStatus::Hired : JobApplicationStatus::Withdrawn)
        ->and($application->latestOffer->status)->toBe($accepted ? JobOfferStatus::Accepted : JobOfferStatus::Cancelled)
        ->and($interview->refresh()->status)->toBe(InterviewStatus::Cancelled);
});

test('an overlapping interview can only be booked once when a participant is shared', function (string $sharedParticipant) {
    $first = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $secondFactory = JobApplication::factory()->status(JobApplicationStatus::Shortlisted);
    $second = $sharedParticipant === 'employer'
        ? $secondFactory->for($first->jobListing)->create()
        : $secondFactory->for($first->applicant, 'applicant')->create();
    $participant = $sharedParticipant === 'employer' ? $first->jobListing->employer : $first->applicant;

    $start = now()->addDays(2)->startOfHour();
    $requests = array_map(fn (JobApplication $application, int $offset): array => [
        'uri' => "/api/v1/employer/applications/{$application->id}/interviews",
        'method' => 'POST',
        'token' => $application->jobListing->employer->createToken('schedule')->plainTextToken,
        'payload' => [
            'scheduledAt' => $start->copy()->addMinutes($offset)->toIso8601String(),
            'durationMinutes' => 45,
            'timezone' => 'UTC',
            'location' => 'Video call',
        ],
    ], [$first, $second], [0, 15]);

    [$firstResponse, $secondResponse] = competingApiRequests('users', $participant->id, $requests);

    $firstBooked = $firstResponse['status'] === 201;
    $winner = $firstBooked ? $first : $second;
    $rejection = $firstBooked ? $secondResponse : $firstResponse;
    $interviews = Interview::query()->whereIn('job_application_id', [$first->id, $second->id])->get();

    expect($firstResponse['status'])->toBe($firstBooked ? 201 : 422)
        ->and($secondResponse['status'])->toBe($firstBooked ? 422 : 201)
        ->and($rejection['body']['errors']['scheduledAt'])->toContain('The employer or candidate already has an overlapping interview.')
        ->and($interviews)->toHaveCount(1)
        ->and($interviews->first()->job_application_id)->toBe($winner->id)
        ->and($interviews->first()->status)->toBe(InterviewStatus::Scheduled);
})->with(['same employer' => 'employer', 'same candidate' => 'candidate']);

test('an employer write chosen as the deadlock victim is retried and completes', function () {
    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $interview = Interview::factory()->for($application)->create();
    $worker = new Process(
        [PHP_BINARY, base_path('tests/Support/run-api-request.php')],
        base_path(),
        input: json_encode([
            'uri' => "/api/v1/employer/applications/{$application->id}/status",
            'method' => 'PATCH',
            'token' => $application->jobListing->employer->createToken('reject')->plainTextToken,
            'payload' => ['status' => 'rejected'],
        ], JSON_THROW_ON_ERROR),
        timeout: 25,
    );

    try {
        DB::beginTransaction();

        try {
            // InnoDB rolls back the transaction with fewer changes, so these rows make the request the victim.
            DB::table('cache')->insert(array_map(
                fn (int $row): array => ['key' => "deadlock-weight-{$row}", 'value' => '', 'expiration' => 0],
                range(1, 200),
            ));
            DB::table('interviews')->lockForUpdate()->find($interview->id, ['id']);
            $worker->start();

            $deadline = hrtime(true) + 10_000_000_000;
            do {
                $waiting = (int) DB::selectOne('
                    SELECT COUNT(*) AS waiting FROM performance_schema.data_lock_waits
                    WHERE BLOCKING_THREAD_ID = PS_CURRENT_THREAD_ID()
                ')->waiting;
                if ($waiting === 0) {
                    expect($worker->isRunning())->toBeTrue($worker->getOutput().$worker->getErrorOutput());
                    usleep(25_000);
                }
            } while ($waiting === 0 && hrtime(true) < $deadline);
            expect($waiting)->toBeGreaterThan(0, 'The request must hold the application lock and wait for the interview.');

            // The request holds this row, so acquiring it here proves the request lost the deadlock.
            expect(DB::table('job_applications')->lockForUpdate()->find($application->id, ['id']))->not->toBeNull();
        } finally {
            DB::rollBack();
        }

        expect($worker->wait())->toBe(0, $worker->getErrorOutput());
        $response = json_decode($worker->getOutput(), true, flags: JSON_THROW_ON_ERROR);
    } finally {
        if ($worker->isRunning()) {
            $worker->stop(1);
        }
    }

    expect($response['status'])->toBe(200)
        ->and($application->refresh()->status)->toBe(JobApplicationStatus::Rejected)
        ->and($interview->refresh()->status)->toBe(InterviewStatus::Cancelled);
    $this->assertDatabaseCount('recruiting_team_activity', 1);
});

test('only one applicant can claim the last hiring slot and the listing closes', function () {
    $listing = JobListing::factory()->published()->create(['hiring_target' => 1]);
    $applications = JobApplication::factory()->for($listing)->status(JobApplicationStatus::Shortlisted)->count(2)->create();

    Sanctum::actingAs($listing->employer);
    $requests = [];
    foreach ($applications as $application) {
        $offerId = $this->postJson("/api/v1/employer/applications/{$application->id}/offers", ['terms' => 'Proposed starting date.'])
            ->assertCreated()->json('data.offer.id');
        $requests[] = [
            'uri' => "/api/v1/jobseeker/applications/{$application->id}/offers/{$offerId}",
            'method' => 'PATCH',
            'token' => $application->applicant->createToken('accept')->plainTextToken,
            'payload' => ['decision' => 'accept'],
        ];
    }

    [$first, $second] = competingApiRequests('job_listings', $listing->id, $requests);

    $firstHired = $first['status'] === 200;
    $hired = $applications[$firstHired ? 0 : 1]->refresh();
    $other = $applications[$firstHired ? 1 : 0]->refresh();
    $rejection = $firstHired ? $second : $first;

    expect($first['status'])->toBe($firstHired ? 200 : 422)
        ->and($second['status'])->toBe($firstHired ? 422 : 200)
        ->and($rejection['body']['errors']['offer'])->toContain('All openings for this job have been filled.')
        ->and($hired->status)->toBe(JobApplicationStatus::Hired)
        ->and($hired->latestOffer->status)->toBe(JobOfferStatus::Accepted)
        ->and($other->status)->toBe(JobApplicationStatus::Shortlisted)
        ->and($other->latestOffer->status)->toBe(JobOfferStatus::Pending)
        ->and($listing->refresh()->status)->toBe(JobListingStatus::Closed);
    $this->getJson("/api/v1/job-listings/{$listing->id}")->assertNotFound();
});

test('parallel submissions of the same recruiter note save it once', function () {
    $application = JobApplication::factory()->create();
    $request = [
        'uri' => "/api/v1/employer/applications/{$application->id}/notes", 'method' => 'POST',
        'token' => $application->jobListing->employer->createToken('note')->plainTextToken,
        'payload' => ['clientKey' => '0b9f6a34-6d0c-4a1e-9d65-2f1f3f0f7c11', 'body' => 'Call the candidate on Friday.'],
    ];

    $results = competingApiRequests('job_applications', $application->id, [$request, $request]);

    expect(array_column($results, 'status'))->toBe([201, 201]);
    $this->assertDatabaseCount('recruiter_notes', 1);
});

test('two sign-ins with the same recovery code cannot both succeed', function () {
    $user = User::factory()->create(['role' => 'employer']);
    $twoFactor = app(TwoFactorAuthentication::class);
    $secret = $twoFactor->prepare($user)['secret'];
    [$recoveryCode] = $twoFactor->confirm($user->id, TimeBasedCode::at($secret, intdiv(time(), 30)));
    $request = [
        'uri' => '/api/v1/auth/login', 'method' => 'POST', 'token' => '',
        'payload' => ['email' => $user->email, 'password' => 'password', 'twoFactorCode' => $recoveryCode],
        'headers' => ['Origin' => 'http://localhost:3000'],
    ];

    $results = competingApiRequests('two_factor_credentials', $user->id, [$request, $request], 'user_id');

    expect(collect($results)->pluck('status')->sort()->values()->all())->toBe([200, 422])
        ->and($twoFactor->recoveryCodesLeft($user->id))->toBe(7);
});
