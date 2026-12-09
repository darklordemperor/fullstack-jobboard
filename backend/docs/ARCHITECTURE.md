# Backend Architecture Reference

A detailed walkthrough of the `Domain` and `Application` layers: what lives where, which
rules are enforced at which altitude, and the conventions that hold across all five
bounded contexts.

`README.md` covers the API surface, endpoints, and setup. This document covers the inside
of `app/`. File totals and line counts were measured on 2026-11-08.

## Contents

- [Layer map](#layer-map)
- [Domain layer](#domain-layer)
- [Application layer](#application-layer)
- [Conventions](#conventions)
- [Boundary enforcement](#boundary-enforcement)
- [Testing map](#testing-map)
- [Known rough edges](#known-rough-edges)

## Layer map

```text
app/
├── Domain/          41 files, ~989 lines     no framework imports at all
│   └── <Context>/{Entities,Enums,ValueObjects,Repositories}
├── Application/     73 files, ~1,383 lines   no HTTP, Eloquent, or Laravel imports
│   └── <Context>/{UseCases,DTOs,Contracts,Exceptions}
├── Infrastructure/  adapters: Eloquent repositories, auth, hashing, storage, notifiers
├── Http/            controllers, FormRequests, Resources, middleware
├── Models/          Eloquent models (only ever touched by Infrastructure)
└── Providers/       AppServiceProvider — the composition root
```

Five bounded contexts throughout: **Auth**, **JobListings**, **JobApplications**,
**Interviews**, **Admin**.

## Domain layer

Every class is `final readonly` with named-argument constructors. No setters, no Eloquent,
no `Illuminate\`.

| Context | Entity | Enums | Value objects | Repository contracts |
| --- | --- | --- | --- | --- |
| Auth | `User` (43) | `UserRole` | `Email`, `UserName`, `PasswordHash` | `UserRepository` |
| JobListings | `JobListing` (117) | `JobListingStatus`, `EmploymentType` | `SalaryRange`, `JobListingSearchCriteria`, `JobListingPage`, `JobListingFacets`, `JobListingStatusCounts` | `JobListingRepository`, `SavedJobListingRepository` |
| JobApplications | `JobApplication` (111) | `JobApplicationStatus` | `ResumeAttachment`, `JobApplicationPage`, `JobApplicationStatusCounts` | `JobApplicationRepository` |
| Interviews | `Interview` (151) | `InterviewStatus` | `InterviewPage`, `InterviewStatusCounts` | `InterviewRepository` |
| Admin | `AdminDashboard`, `AdminAuditEntry` | `AdminUserStatus`, `AdminActivityType`, `AdminAuditAction` | `AdminDashboardStats`, `AdminMetric`, `AdminGrowthPoint`, `AdminActivity`, `AdminUserSummary`, `AdminUserPage`, `AdminAuditEntryPage` | `AdminDashboardRepository`, `AdminAuditLogRepository` |

### Job application lifecycle

`JobApplication::transitionTo()` selects employer-managed changes from the current status.
Terminal states map to an empty set of possible transitions.

```text
Submitted    -> Reviewing | Shortlisted | Rejected
Reviewing    -> Shortlisted | Rejected
Shortlisted  -> Rejected, or Hired through candidate offer acceptance
Rejected / Hired / Withdrawn -> (terminal)
```

A same-status call short-circuits and returns `$this`. Anything else throws
`DomainException` naming both statuses.

`withdraw()` is a separate entry point, open only from `Submitted`, `Reviewing`, and
`Shortlisted` — a candidate cannot withdraw after being hired or rejected.

`sendOffer()` creates an offer version for a shortlisted application. Candidate responses and employer withdrawals check the current offer ID and whether it is still pending at the sampled time. The use cases read the clock under the application row lock. Acceptance moves the application to `Hired` and cancels active interviews in the same transaction. Other offer outcomes retain `Shortlisted` and allow new terms. Application lists load only the latest offer and the participant-only history query pages older versions separately.

The application timeline stores stage changes and interview events inside the existing write transactions. The detail query combines those events with timestamps from offer versions and computes pending-offer expiry from the deadline. Only the applicant and the listing owner can query the resulting timeline.

### Interview lifecycle

`Interview` guards the scheduling and outcome transitions:

| Method | Precondition |
| --- | --- |
| `confirm()` | status is `Scheduled` |
| `reschedule()` | `status->isActive()`; resets to `Scheduled` and clears `confirmedAt` |
| `cancel()` | `status->isActive()` |
| `complete()` | status is `Confirmed` **and** `$completedAt >= $this->endsAt()` |
| `markNoShow()` | status is `Confirmed` **and** the call is at or after `endsAt()` |

Rescheduling deliberately forces re-confirmation by the candidate. `endsAt()` is derived
from `scheduledAt + durationMinutes` and never stored.

The scheduling use cases share `Interview::validateSchedule()`. Interview mutations and job-offer expiry use the same PSR clock, which the container binds to the UTC application clock. Outcome writes sample it while holding the interview transaction locks. Recording either outcome preserves the application's current stage.

The entity has a private `copy()` helper using `string|false|null` and
`DateTimeImmutable|false|null` sentinels, where `false` means "keep the current value" and
`null` means "clear it explicitly". That distinction is what lets `reschedule()` null out
`confirmedAt`, which a plain `??` default could not express.

### Job listing lifecycle

`Closed` is a one-way door: `updateDetails()` and `publish()` both throw on a closed
listing. `publish()` preserves the original timestamp via
`publishedAt: $this->publishedAt ?? $publishedAt`, so re-publishing never rewrites
history. `applicationsCount` and `shortlistedCount` ride along as projection fields
defaulting to `0`.

### Value objects validate in their constructors

- `Email` — trims, lowercases, then `FILTER_VALIDATE_EMAIL`.
- `UserName` — trims, requires 1–255 characters.
- `SalaryRange` — rejects a negative minimum and a maximum below the minimum.
- `PasswordHash` — rejects an empty string.

An invalid instance cannot exist, so no use case re-checks these.

### Behaviour on enums

`InterviewStatus::isActive()` and `JobApplicationStatus::employerManagedCases()` keep
status grouping on the enum instead of scattering `in_array` checks through controllers.

### Repository contracts

The interfaces live *in* `Domain/<Context>/Repositories` and are typed entirely in domain
terms — `findByEmail(Email $email): ?User`,
`searchPublished(JobListingSearchCriteria $criteria): JobListingPage`.

The one notable push-down is `InterviewRepository::hasActiveConflict()`. Double-booking
detection needs a query, so the domain declares the question and
`EloquentInterviewRepository` answers it. Its `$ignoreInterviewId` parameter exists so a
reschedule does not collide with the interview's own current slot.

## Application layer

Every class is `final readonly`, dependencies arrive through the constructor as
interfaces, and every use case exposes exactly one public method — `execute()`. A
`grep -L "function execute"` over all 32 use cases returns nothing.

| Context | Use cases | DTOs | Ports | Exceptions |
| --- | --- | --- | --- | --- |
| Auth | 5 | 3 | `AuthSession`, `PasswordHasher` | 4 |
| JobListings | 11 | 5 | — | 2 |
| JobApplications | 6 | 7 | `ResumeStorage`, `JobApplicationNotifier` | 3 |
| Interviews | 7 | 3 | `InterviewNotifier` | 3 |
| Admin | 5 | 3 | `AdminActionTransaction` | raw `DomainException` |

### The shape of a use case

Load, authorize, orchestrate, notify:

```php
$application = $this->applications->findById($id) ?? throw new JobApplicationNotFound;    // load
if (! $application->belongsToEmployer($employerId)) {                                     // authorize
    throw new JobApplicationAccessDenied;
}
$updated = $this->applications->save(                                                     // orchestrate
    $application->transitionTo($status, new DateTimeImmutable),
);
$this->notifier->notifyApplicantOfStatusChange($updated);                                 // notify
```

The `?? throw` expression-throw idiom is used throughout. Authorization always delegates
to an entity predicate (`belongsTo`, `belongsToEmployer`, `belongsToApplicant`,
`belongsToCandidate`): the use case decides *who may*, the entity answers *whose is it*.
State transitions are never computed in a use case — always `$entity->transition(...)`
followed by `save()`.

### Ports

`Contracts/` holds only what the application layer needs from the outside world. These
live under `Application/` rather than `Domain/` because they are orchestration concerns,
not domain vocabulary.

| Port | Surface | Keeps out |
| --- | --- | --- |
| `AuthSession` | `login(int)`, `currentUserId(): ?int`, `logout()` | Laravel guards, request objects |
| `PasswordHasher` | `hash(): PasswordHash`, `verify(string, PasswordHash): bool` | the `Hash` facade; returning a value object prevents confusing a hash with a plaintext password |
| `ResumeStorage` | `store`, `read`, `delete` over `ResumeUploadData` / `ResumeFileData` | `UploadedFile`, the `Storage` facade |
| `JobApplicationNotifier` | `notifyEmployerOfNewApplication`, `notifyEmployerOfWithdrawal`, `notifyApplicantOfStatusChange` | queues, mail and database channels |
| `InterviewNotifier` | `notifyCandidateOfSchedule`, `notifyEmployerOfConfirmation`, `notifyCandidateOfCancellation`, `notifyCandidateOfCompletion` | as above |
| `AdminActionTransaction` | `run(Closure)` | Laravel's `DB` facade and transaction mechanism |

Notifier methods are named for intent, not for mechanism — there is no `send(Notification)`
anywhere in the layer.

`AppServiceProvider` binds all thirteen ports (7 repositories, `AuthSession`,
`PasswordHasher`, `ResumeStorage`, 2 notifiers, and the admin transaction port) in a single block.

### Notable use cases

**`SubmitJobApplication`** — the only use case with compensation logic. The resume is
written to storage before the database row, so `create()` is wrapped in try/catch; on any
`Throwable` the orphaned file is deleted before the exception is rethrown. Storage is not
transactional, so this stands in for a transaction.

**`UpdateAdminUser`** — three safety rules, none expressible on a single entity, which is
why they live here:

1. you cannot suspend your own account;
2. you cannot demote your own admin account;
3. you cannot suspend or demote the last active administrator — guarded by
   `countActiveAdmins() <= 1`, queried only when the target is in fact an admin being
   changed.

The update plus its one-or-more `AdminAuditEntry` records run through
`AdminActionTransaction`, so a failed audit write rolls back the user mutation. Actor and
target identity snapshots are stored alongside nullable user IDs, keeping the append-only
history readable even if either account is later deleted. `ListAdminAuditEntries` owns
search normalization and delegates pagination/filtering through `AdminAuditLogRepository`.

**`UpdateAccountProfile`** — email uniqueness is checked only when the email actually
changed, so saving an unchanged profile cannot self-collide. A password change requires the
current password to verify; a missing, empty, or wrong one all collapse to
`InvalidCredentials`.

**`LoginUser`** — the credential check and the suspension check are ordered and distinct: a
wrong password yields `InvalidCredentials`, a correct password on a suspended account
yields `AccountSuspended`. No session starts in either case.

**`ScheduleInterview` / `RescheduleInterview`** — authorization, cross-aggregate state
(the application must be `Shortlisted`), future-dating, the 15–480 minute duration bound,
and conflict detection all sit in the use case; only the status machine is in the entity.
`RescheduleInterview` passes `$interview->id` as `$ignoreInterviewId`.

**Read-side use cases** are intentionally thin. `ListEmployerInterviews` is a four-line
pass-through. The ones that do more either combine two reads into a result DTO
(`SearchJobListings` returns page + facets; `ListEmployerJobApplications` returns page +
status counts) or re-authorize first — `ListEmployerJobApplications` loads the job listing
and checks `belongsTo()` before listing applicants, so an employer cannot read another's
pipeline by guessing an ID.

### DTOs

Nineteen, all `final readonly` with promoted public properties, no methods, no validation.
Two shapes:

- **Input** (`SubmitJobApplicationData`, `ScheduleInterviewData`, `UpdateAdminUserData`, …)
  — flat primitives plus domain enums. Controllers build these from
  `$request->validated(...)`. Format validation already happened in the FormRequest; domain
  invariants happen when the use case wraps values in `new Email(...)` or
  `new SalaryRange(...)`.
- **Output** (`SearchJobListingsResult`, `ListEmployerJobApplicationsResult`,
  `ListJobseekerApplicationsResult`, `ListEmployerJobListingsResult`) — exist because one
  endpoint needs two repository reads returned together. They compose domain value objects
  rather than flattening them.

`ResumeUploadData` and `ResumeFileData` are structurally identical but deliberately
separate: one is what comes in, the other what goes out, and merging them would couple the
two directions.

### Exceptions

Twelve classes, each with a no-argument constructor that hardcodes its own user-facing
message, so the HTTP layer never writes error copy. Controllers translate them:

| Exception | Base | Translated to |
| --- | --- | --- |
| `InvalidCredentials` | `DomainException` | `ValidationException` keyed to `email` (or `currentPassword` on a profile update) |
| `EmailAlreadyRegistered` | `DomainException` | `ValidationException` keyed to `email` |
| `AccountSuspended` | `DomainException` | `ApiResponse::error(..., 403)` |
| `UnauthenticatedUser` | `DomainException` | not caught; routes sit behind `auth:sanctum`, which answers first |
| `JobListingNotFound`, `JobApplicationNotFound`, `JobApplicationResumeNotFound`, `InterviewNotFound` | `RuntimeException` | `NotFoundHttpException` → 404 |
| `JobListingAccessDenied`, `JobApplicationAccessDenied`, `InterviewAccessDenied` | `RuntimeException` | `AccessDeniedHttpException` → 403 |
| `InterviewConflict` | `RuntimeException` | 422 with the message keyed to `scheduledAt` |

`bootstrap/app.php` registers a global `respond` hook that rewrites every `api/*` error
into the standard `{ success, data, message, errors }` envelope, so these translations all
surface in one consistent shape.

## Conventions

- `final readonly` classes everywhere in both layers; named arguments at call sites.
- One public `execute()` per use case.
- `?? throw new SomethingNotFound` for the load step.
- Authorization via entity predicates, never via inline ID comparison in a use case.
- Entities return new instances; nothing mutates in place.
- Entities receive timestamps as parameters, which is what makes the domain tests
  deterministic.

## Boundary enforcement

`tests/Unit/Architecture/CleanArchitectureTest.php` recursively reads every PHP file in a
layer and asserts the forbidden namespaces never appear as text:

- `app/Domain` may not reference `App\Application\`, `App\Http\`, `App\Infrastructure\`,
  `App\Models\`, `Illuminate\`, or `Laravel\`.
- `app/Application` may not reference `App\Http\`, `App\Infrastructure\`, `App\Models\`,
  `Illuminate\`, or `Laravel\`.

It is a crude textual check, but it runs as its own CI step ahead of the main suite.

In practice the HTTP layer references `App\Domain\` in 24 files, almost exclusively
**enums** — for `Rule::enum()` in FormRequests and `tryFrom()` on query parameters. Only
two files import an entity or value object (`EmployerJobListingController` → `JobListing`,
`InterviewController` → `InterviewPage`), both merely for return-type hints. Entities are
constructed in exactly one place: the Eloquent repositories, which alias the entity on
import so it does not collide with the model name.

## Testing map

| Level | Files | Style |
| --- | --- | --- |
| Domain | `InterviewDomainTest`, `JobApplicationDomainTest` | pure; no database, no container |
| Application | `AuthUseCasesTest`, `JobListingUseCasesTest`, `AdminDashboardUseCaseTest` | hand-written fakes in `tests/Fakes/` |
| Architecture | `Architecture/CleanArchitectureTest` | namespace greps |
| Feature | 11 files including `OpenApiContractTest` | full HTTP, `RefreshDatabase` |

The application-layer tests assert orchestration specifically: that registration hashes
*and* starts a session, that a rejected login starts *no* session, that publishing by a
different employer is refused.

## Known rough edges

Recorded as observations, not as defects to fix blindly.

1. **Some rules throw bare `DomainException`** with inline strings rather than a named
   class — "You have already applied to this job listing.", "Only shortlisted applications
   can be scheduled for an interview.", and all three `UpdateAdminUser` guards. They land
   as 422s so behaviour is correct, but they cannot be caught by type the way the named
   exceptions can.
2. **Uneven use-case test coverage.** Interviews and JobApplications have no
   application-layer unit tests; their rules are covered through entity tests and the
   Feature API tests instead.
3. **`GetJobApplicationResume` takes a role as a raw string** — it compares
   `$requesterRole === 'jobseeker'` rather than accepting a `UserRole` enum, unlike every
   other use case in the layer.
