# Backend Architecture Reference

How the code inside `app/` is organized: the modules, the layers, the rules each layer
enforces, and the conventions that keep them consistent. `README.md` covers the API,
endpoints and setup.

The backend is a **modular monolith**: one Laravel application and one database, split into
five modules. File and line counts were measured on 2026-12-23 and will drift. The rules
under [Boundary enforcement](#boundary-enforcement) are checked by tests.

## Contents

- [Modules](#modules)
- [Layer map](#layer-map)
- [Domain layer](#domain-layer)
- [Application layer](#application-layer)
- [Infrastructure layer](#infrastructure-layer)
- [HTTP layer](#http-layer)
- [Locks and transactions](#locks-and-transactions)
- [Conventions](#conventions)
- [Boundary enforcement](#boundary-enforcement)
- [Testing map](#testing-map)
- [Known rough edges](#known-rough-edges)

## Modules

| Module | Owns | May import |
| --- | --- | --- |
| Auth | Accounts, sign-in, passwords | nothing |
| JobListings | Listings, companies, saved searches, recruiting teams, screening questions | nothing |
| JobApplications | Applications, drafts, resumes, offers, messages, notes, onboarding | Auth, JobListings |
| Interviews | Scheduling, rescheduling, outcomes, feedback, reminders | JobApplications |
| Admin | Dashboard, audit log, moderation, operations | Auth, JobListings |

The table covers `Domain` and `Application`. Imports only point upward, so there are no
cycles.

JobApplications sometimes needs something from Interviews, for example to cancel interviews
when an application is withdrawn. It declares the `ApplicationInterviews` contract and
Interviews implements it in `CoordinateApplicationInterviews`. Use the same approach when a
module needs one that already depends on it.

`Infrastructure` and `Http` are shared by all modules and are not split.

## Layer map

```text
app/
├── Domain/          87 files, ~2,350 lines    plain PHP, no framework imports
│   └── <Module>/{Entities,Enums,ValueObjects,Repositories}
├── Application/     108 files, ~3,400 lines   use cases, no HTTP, Eloquent or Laravel imports
│   └── <Module>/{UseCases,DTOs,Contracts,Exceptions}
├── Infrastructure/  82 files, ~7,800 lines    Eloquent and SQL, auth, mail, storage, queue, monitoring
├── Http/            102 files, ~5,350 lines   controllers, form requests, resources, middleware
├── Models/          7 Eloquent models
└── Providers/       AppServiceProvider binds contracts to implementations
```

JobListings also has a `Services` and an `Exceptions` folder under `Domain`.

## Domain layer

Entities and value objects are `final readonly`, apart from the static helper
`JobListingDeadline`. They have no setters and import nothing from Laravel.

| Module | Entities | Enums | Repository contracts |
| --- | --- | --- | ---: |
| Auth | `User` | `UserRole` | 1 |
| JobListings | `JobListing`, `CompanyProfile`, `SavedJobSearch` | `JobListingStatus`, `EmploymentType`, `JobListingReviewAction` | 8 |
| JobApplications | `JobApplication`, `JobApplicationDraft`, `SavedResume` | `JobApplicationStatus`, `JobApplicationNextAction`, `JobOfferStatus` | 15 |
| Interviews | `Interview` | `InterviewStatus`, `RescheduleProposalStatus` | 2 |
| Admin | `AdminDashboard`, `AdminAuditEntry` | `AdminUserStatus`, `AdminActivityType`, `AdminAuditAction`, `MonitoredScheduledTask` | 3 |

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

`Interview` guards the scheduling and outcome transitions. An interview is active while it is
`Scheduled` or `Confirmed`.

| Method | Precondition |
| --- | --- |
| `confirm()` | `Scheduled`, not started, and no reschedule request waiting for the employer |
| `decline()` | active and upcoming |
| `requestReschedule()` | active and upcoming, no pending request, and a different future time |
| `resolveReschedule()` | active, and the request ID matches the pending request |
| `reschedule()` | active. Resets to `Scheduled` so the candidate confirms again |
| `cancel()` | active |
| `complete()` and `markNoShow()` | `Confirmed`, at or after `endsAt()` |

`endsAt()` is derived from `scheduledAt + durationMinutes` and never stored. The use cases
that schedule interviews share `Interview::validateSchedule()`. They read a PSR clock, which
the container binds to the UTC application clock. Recording an outcome keeps the
application's current stage.

### Job listing lifecycle

`Closed` is final: `updateDetails()` and `publish()` both throw on a closed listing.
Publishing again keeps the original publication time.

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

The interfaces live in `Domain/<Module>/Repositories` and use domain types. Reads that
change under concurrency take a closure, so the implementation can lock the row, run the
change and save in one transaction. `InterviewRepository::update(int $id, Closure $change)`
is an example.

## Application layer

Use cases, DTOs and contracts are free of framework code. Dependencies arrive through the
constructor as interfaces.

| Module | Use cases | DTOs | Contracts | Exceptions |
| --- | ---: | ---: | --- | ---: |
| Auth | 5 | 3 | `AuthSession`, `PasswordHasher` | 4 |
| JobListings | 18 | 5 | `SavedJobSearchDigestNotifier` | 3 |
| JobApplications | 17 | 7 | `ApplicationInterviews`, `CandidateAccountClosure`, `JobApplicationNotifier`, `JobApplicationTransaction`, `ResumeStorage` | 5 |
| Interviews | 14 | 3 | `InterviewNotifier` | 3 |
| Admin | 8 | 3 | `AdminActionTransaction` | 0 |

Most of the 62 use cases expose one public `execute()`. The nine named `Manage...`, such as
`ManageRecruiterNotes`, and `CoordinateApplicationInterviews` group a few closely related
operations instead.

### The shape of a use case

Load, authorize, change, notify. `ScheduleInterview` shows the pattern:

```php
$interview = $this->transaction->run($data->jobApplicationId, function () use ($data): Interview {
    $application = $this->applications->findById($data->jobApplicationId)
        ?? throw new JobApplicationNotFound;                                   // load
    if (! $application->belongsToEmployer($data->employerId)) {                // authorize
        throw new InterviewAccessDenied;
    }
    // check the stage and the schedule, then create the interview               change
});
$this->notifier->notifyCandidateOfSchedule($interview);                        // notify
```

Entities answer who a record belongs to and which transitions are valid. Use cases combine
those answers. **Notifications are sent after the transaction**, so a rollback or a retry
cannot send one for work that was not saved.

### Contracts

`Contracts/` holds what the application layer needs from outside: sessions, password
hashing, resume files, transactions, notifications, account closure and the interview
operations described under [Modules](#modules). Notifier methods are named for what
happened, for example `notifyEmployerOfWithdrawal`.

`AppServiceProvider` makes all 42 bindings in one block: 30 domain contracts, 10 application
contracts, the clock and the database notification channel.

### Notable use cases

**`SubmitJobApplication`** — A new resume is stored before the database row. If anything
fails afterwards the file is deleted, because storage cannot take part in a database
transaction. The listing is locked while the application is created.

**`UpdateAdminUser`** — three safety rules, none expressible on a single entity, which is
why they live here:

1. you cannot suspend your own account;
2. you cannot demote your own admin account;
3. you cannot suspend or demote the last active administrator — guarded by
   `countActiveAdmins() <= 1`, queried only when the target is in fact an admin being
   changed.

The checks, the update and its `AdminAuditEntry` records run through
one `AdminActionTransaction`, so a failed audit write rolls back the user mutation. Actor and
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

**`ScheduleInterview`** — Checks ownership, that the application is `Shortlisted`, and the
schedule. The repository detects overlapping interviews while it holds the locks and throws
`InterviewConflict`.

### DTOs

All 21 are `final readonly` with public properties, no methods and no validation. Input DTOs
are built from validated requests. Output DTOs exist where one endpoint returns two reads
together, such as a page and its status counts.

### Exceptions

There are 15 application exceptions and one in the domain, `ScreeningQuestionsChanged`. Most
carry their own user-facing message. Controllers translate them:

| Exception | Response |
| --- | --- |
| `...NotFound` for listings, reports, applications, interviews and resumes | 404, except `SavedResumeNotFound` during submission, which is a 422 on `savedResumeId` |
| `...AccessDenied` | 403 |
| `AccountSuspended` | 403 |
| `InvalidCredentials`, `EmailAlreadyRegistered` | 422 on the matching field |
| `InterviewConflict` | 422 on `scheduledAt` or `status` |
| `DomainException` | 422 with the message on the field that caused it |

`bootstrap/app.php` rewrites every `api/*` error into the standard
`{ success, data, message, errors }` envelope.

## Infrastructure layer

`Persistence/Eloquent` holds two kinds of class:

- `Eloquent...` classes implement a contract from `Domain` or `Application`.
- Classes such as `RecruiterWorkday`, `TalentPool` and `TalentInvitations` have no contract.
  They serve features that are mostly SQL, and controllers call them directly.

Use a contract and a use case when a feature has business rules worth testing without a
database. Use a persistence class when it is mainly a query.

`Monitoring` reports server errors, failed jobs, slow queries, deadlocks and lock timeouts to
the `monitoring` log channel. See [Production Monitoring](../README.md#production-monitoring).

`InvitationStatistics` can cache invitation totals in Redis. It is off by default. See the
[performance report](../../docs/BATCH_J_PERFORMANCE.md).

## HTTP layer

Controllers check access, validate input, call a use case or a persistence class, and shape
the response. **They contain no queries or transactions.** Domain enums, entities and
repository contracts may be used here. `CandidateDataExportController` is the only class that
imports an Eloquent model.

## Locks and transactions

Writes that lock several rows take them in this order. Skipping a step is fine, going back
is not:

1. Reassignment plan
2. Assignment rule
3. Team membership
4. Application
5. Listing
6. Accounts, by ascending ID

`tests/Integration/LockOrderTest.php` checks the order on MySQL. Contended writes are retried
when the database reports a deadlock, and each deadlock is logged. Requests that create something and may
be repeated, such as recruiter notes, accept a client key so a retry returns the saved
record.

## Conventions

- `final readonly` classes, with named arguments at call sites.
- `?? throw new SomethingNotFound` for the load step.
- Ownership checks go through entity predicates such as `belongsToEmployer()`.
- Entities return new instances and receive timestamps as parameters.
- New modules go into the table in `CleanArchitectureTest` as well as this document.

## Boundary enforcement

`tests/Unit/Architecture/CleanArchitectureTest.php` reads the source files and runs as its
own CI step. It fails when:

- `app/Domain` mentions Application, Http, Infrastructure, Models, `Illuminate\` or `Laravel\`.
- `app/Application` mentions Http, Infrastructure, Models, `Illuminate\` or `Laravel\`.
- A module imports one that is not listed for it under [Modules](#modules), or the list
  would allow a cycle.
- `app/Http` uses the `DB` facade or the query builder.

These are text checks. They do not catch, for example, an Eloquent query built from a model
inside a controller.

## Testing map

| Level | Where | Style |
| --- | --- | --- |
| Domain and use cases | `tests/Unit` | mostly without a database, hand-written fakes in `tests/Fakes` |
| Architecture | `tests/Unit/Architecture` | text checks on the source |
| API | `tests/Feature`, 51 files | full HTTP requests on SQLite |
| Query growth | `tests/Feature/QueryCountTest.php` | the same list with few and many rows must use the same number of queries |
| Concurrency | `tests/Integration` | parallel requests against MySQL 8.4 |

Lazy loading throws outside production, so any test that triggers an N+1 through a
relationship fails.

## Known rough edges

1. **Some rules throw a plain `DomainException`** with an inline message, for example "You
   have already applied to this job listing." They return 422 as intended but cannot be
   caught by type.
2. **Few use cases have unit tests.** Interview and application use cases are covered through
   entity tests and the API tests.
3. **`GetJobApplicationResume` takes the role as a string** instead of `UserRole`.
4. **Infrastructure is not split by module**, so a persistence class can still query another
   module's tables.
