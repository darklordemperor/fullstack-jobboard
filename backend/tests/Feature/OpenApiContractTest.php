<?php

use App\Domain\Admin\Enums\AdminActivityType;
use App\Domain\Admin\Enums\AdminAuditAction;
use App\Domain\Admin\Enums\AdminUserStatus;
use App\Domain\Auth\Enums\EmployerClosureReason;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Enums\JobOfferStatus;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Enums\JobListingReviewAction;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Http\Requests\Api\Admin\StoreJobListingReviewRequest;
use App\Http\Requests\Api\Auth\ForgotPasswordRequest;
use App\Http\Requests\Api\Auth\LoginRequest;
use App\Http\Requests\Api\Auth\RegisterRequest;
use App\Http\Requests\Api\Auth\ResetPasswordRequest;
use App\Http\Requests\Api\Interviews\ProposeRescheduleRequest;
use App\Http\Requests\Api\Interviews\ResolveRescheduleRequest;
use App\Http\Requests\Api\Interviews\StoreInterviewRequest;
use App\Http\Requests\Api\JobApplications\RespondToJobOfferRequest;
use App\Http\Requests\Api\JobApplications\SendJobOfferRequest;
use App\Http\Requests\Api\JobApplications\StoreJobApplicationDraftRequest;
use App\Http\Requests\Api\JobApplications\StoreJobApplicationRequest;
use App\Http\Requests\Api\JobApplications\StoreSavedResumeRequest;
use App\Http\Requests\Api\JobApplications\UpdateJobApplicationStatusRequest;
use App\Http\Requests\Api\JobListings\AcceptRecruitingEmailInvitationRequest;
use App\Http\Requests\Api\JobListings\StoreJobListingReportRequest;
use App\Http\Requests\Api\JobListings\StoreJobListingRequest;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Route as RouteFacade;

test('the OpenAPI document is valid JSON and covers every API route', function () {
    $response = $this->get('/api/v1/openapi.json')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.oai.openapi+json');

    /** @var array<string, mixed> $document */
    $document = $response->json();

    expect($document)
        ->toHaveKey('openapi', '3.1.0')
        ->toHaveKey('info.title', 'JobBoard API')
        ->toHaveKey('servers.0.url', '/api/v1');

    $operationIds = [];

    collect(RouteFacade::getRoutes()->getRoutes())
        ->filter(fn (Route $route): bool => str_starts_with($route->uri(), 'api/v1'))
        ->each(function (Route $route) use ($document, &$operationIds): void {
            $path = substr($route->uri(), strlen('api/v1')) ?: '/';

            foreach (array_diff($route->methods(), ['HEAD']) as $method) {
                $operation = $document['paths'][$path][strtolower($method)] ?? null;

                expect($operation)
                    ->not->toBeNull("{$method} {$route->uri()} is missing from the OpenAPI document.");

                expect($operation)->toHaveKeys(['operationId', 'responses']);
                $operationIds[] = $operation['operationId'];
            }
        });

    expect(array_unique($operationIds))->toHaveCount(count($operationIds));

    array_walk_recursive($document, function (mixed $value, string|int $key) use ($document): void {
        if ($key !== '$ref' || ! is_string($value) || ! str_starts_with($value, '#/')) {
            return;
        }

        $resolved = $document;

        foreach (explode('/', substr($value, 2)) as $segment) {
            $resolved = is_array($resolved) ? ($resolved[$segment] ?? null) : null;
        }

        expect($resolved)->not->toBeNull("OpenAPI reference {$value} does not resolve.");
    });
});

test('the OpenAPI resource schemas and domain enums match the public API contract', function () {
    /** @var array<string, mixed> $document */
    $document = $this->getJson('/api/v1/openapi.json')->assertOk()->json();
    $schemas = $document['components']['schemas'];

    expect(array_keys($schemas['User']['properties']))->toBe([
        'id', 'name', 'email', 'role', 'emailVerified', 'twoFactorSetupRequired', 'locale', 'createdAt',
    ])->and(array_keys($schemas['JobListing']['properties']))->toBe([
        'id', 'employerId', 'employerName', 'company', 'title', 'description', 'location',
        'workMode', 'employmentType', 'category', 'salary', 'status', 'publishedAt', 'applicationDeadline', 'screeningQuestions', 'screeningVersion', 'createdAt', 'updatedAt',
        'hiringTarget', 'hiredCount', 'moderationHidden', 'moderation',
    ])->and(array_keys($schemas['JobApplication']['properties']))->toBe([
        'id', 'jobListing', 'applicant', 'coverLetter', 'careerProfile', 'screeningResponses', 'assignedRecruiterId', 'resume', 'status', 'offer',
        'hiringTargetReached', 'statusChangedAt', 'withdrawnAt', 'appliedAt', 'updatedAt',
    ])->and(array_keys($schemas['Interview']['properties']))->toBe([
        'id', 'jobApplicationId', 'jobListing', 'employer', 'candidate', 'scheduledAt',
        'endsAt', 'durationMinutes', 'timezone', 'calendarSequence', 'previousSlot', 'location', 'notes', 'status',
        'confirmedAt', 'cancelledAt', 'completedAt', 'declinedAt', 'noShowAt', 'canCandidateRespond', 'canRecordOutcome', 'rescheduleProposal', 'createdAt', 'updatedAt',
    ])->and($schemas['UserRole']['enum'])->toBe(array_column(UserRole::cases(), 'value'))
        ->and($schemas['EmployerClosureReason']['enum'])->toBe(array_column(EmployerClosureReason::cases(), 'value'))
        ->and($schemas['AdminActivityType']['enum'])->toBe(array_column(AdminActivityType::cases(), 'value'))
        ->and($schemas['AdminAuditAction']['enum'])->toBe(array_column(AdminAuditAction::cases(), 'value'))
        ->and($schemas['AdminUserStatus']['enum'])->toBe(array_column(AdminUserStatus::cases(), 'value'))
        ->and($schemas['EmploymentType']['enum'])->toBe(array_column(EmploymentType::cases(), 'value'))
        ->and($schemas['JobListingStatus']['enum'])->toBe(array_column(JobListingStatus::cases(), 'value'))
        ->and($schemas['JobListingReviewAction']['enum'])->toBe(array_column(JobListingReviewAction::cases(), 'value'))
        ->and($schemas['JobApplicationStatus']['enum'])->toBe(array_column(JobApplicationStatus::cases(), 'value'))
        ->and($schemas['JobOfferStatus']['enum'])->toBe(array_column(JobOfferStatus::cases(), 'value'))
        ->and($schemas['EmployerManagedJobApplicationStatus']['enum'])->toBe(array_column(JobApplicationStatus::employerManagedCases(), 'value'))
        ->and($schemas['InterviewStatus']['enum'])->toBe(array_column(InterviewStatus::cases(), 'value'));
});

test('protected operations document Sanctum session authentication', function () {
    /** @var array<string, mixed> $document */
    $document = $this->getJson('/api/v1/openapi.json')->assertOk()->json();

    expect($document['paths']['/job-listings']['get']['security'])->toBe([])
        ->and($document['paths']['/auth/login']['post']['security'])->toBe([])
        ->and($document['paths']['/auth/me']['get']['security'])->toBe([
            ['sanctumSession' => []],
        ])->and($document['paths']['/employer/job-listings']['post']['security'])->toBe([
            ['sanctumSession' => [], 'xsrfToken' => []],
        ]);

    foreach ([
        '/auth/language' => 'patch',
        '/notifications/preferences' => 'put',
        '/employer/applications/{jobApplication}/assignment' => 'put',
        '/employer/interviews/{interview}/feedback' => 'post',
        '/job-applications/{jobApplication}/messages' => 'post',
        '/job-applications/{jobApplication}/messages/read' => 'patch',
    ] as $path => $method) {
        expect($document['paths'][$path][$method]['security'])->toBe([['sanctumSession' => [], 'xsrfToken' => []]]);
    }
});

test('documented required request fields match Laravel validation rules', function () {
    /** @var array<string, mixed> $document */
    $document = $this->getJson('/api/v1/openapi.json')->assertOk()->json();

    $requests = [
        'LoginRequest' => LoginRequest::class,
        'RegisterRequest' => RegisterRequest::class,
        'ForgotPasswordRequest' => ForgotPasswordRequest::class,
        'ResetPasswordRequest' => ResetPasswordRequest::class,
        'JobListingWriteRequest' => StoreJobListingRequest::class,
        'JobListingReportRequest' => StoreJobListingReportRequest::class,
        'JobListingReviewRequest' => StoreJobListingReviewRequest::class,
        'JobApplicationWriteRequest' => StoreJobApplicationRequest::class,
        'JobApplicationDraftWriteRequest' => StoreJobApplicationDraftRequest::class,
        'SavedResumeWriteRequest' => StoreSavedResumeRequest::class,
        'JobApplicationStatusRequest' => UpdateJobApplicationStatusRequest::class,
        'SendJobOfferRequest' => SendJobOfferRequest::class,
        'RespondToJobOfferRequest' => RespondToJobOfferRequest::class,
        'InterviewWriteRequest' => StoreInterviewRequest::class,
        'ProposeRescheduleRequest' => ProposeRescheduleRequest::class,
        'ResolveRescheduleRequest' => ResolveRescheduleRequest::class,
        'AcceptRecruitingEmailInvitationRequest' => AcceptRecruitingEmailInvitationRequest::class,
    ];

    foreach ($requests as $schema => $requestClass) {
        $request = new $requestClass;
        $required = collect($request->rules())
            ->reject(fn (array $fieldRules, string $field): bool => str_contains($field, '.'))
            ->flatMap(function (array $fieldRules, string $field): array {
                if (! in_array('required', $fieldRules, true) && ! in_array('present', $fieldRules, true)) {
                    return [];
                }

                return in_array('confirmed', $fieldRules, true)
                    ? [$field, "{$field}_confirmation"]
                    : [$field];
            })
            ->unique()
            ->values()
            ->all();

        expect($document['components']['schemas'][$schema]['required'])
            ->toBe($required, "{$schema} required fields differ from {$requestClass}.");
    }
});
