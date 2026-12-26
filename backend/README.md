# JobBoard Backend API

Laravel backend API for a job board application. This directory contains the API, authentication, database migrations, seeders, Docker setup, and tests. The Next.js frontend now lives in the project-level `frontend/` directory.

[Hiring walkthrough](../docs/concepts.md) · [Architecture](docs/ARCHITECTURE.md) · [Application data model](../docs/architecture/database-erd.svg)

## Bilingual local demo

From the repository root with backend Composer dependencies installed, run the dedicated project below. Use Docker Compose with support for `!override` and `!reset`.

```sh
docker compose -p jobboard-demo -f docker-compose.yml -f docker-compose.demo.yml --profile e2e up -d --build --wait frontend-e2e
```

Visit [the demo](http://127.0.0.1:3002/login) using the numeric address to keep cookies separate from localhost. Use the fictional account definitions in [DemoSeeder](database/seeders/DemoSeeder.php) for this isolated demo. Language changes affect the interface. Submitted content keeps its original language.

DemoSeeder populates an empty local/testing SQLite database once. Its 27,400 core records include 1,000 users, 100 companies, 500 listings, 5,000 applications, 1,000 interviews, 2,000 bookmarks, 500 searches, 800 profiles, 1,200 saved PDFs, 10,000 messages, 300 offers and 5,000 notifications. Supporting records bring the starting total to 42,793 excluding framework metadata and sessions. The two reusable sample PDFs are fictional. Of 500 listings, 350 are published, 100 drafts and 50 closed. Dates are relative to the first seed.

The demo keeps SQLite and private files in project volumes across restarts. The API and Mailpit stay inside the Compose network. Keep this local-only setup separate from development MySQL and the browser-test project. Use the same command with `stop` in place of `up -d --build --wait frontend-e2e` to stop it without deleting the data.

## Current Scope

This checkout is the Laravel backend project. It currently includes:

- Laravel 13 API application
- Sanctum session authentication for SPA clients
- Role field on users: `admin`, `employer`, `jobseeker`
- Clean Architecture job-listing lifecycle: draft, published, closed
- Public job search with filtering, sorting, compact payloads, and pagination
- Jobseeker saved/bookmarked job listings persisted per candidate account
- Employer-owned create, update, publish, and close operations
- Candidate application history, controlled withdrawal, and private PDF resume attachments
- Queued employer and candidate application lifecycle notifications
- Employer-owned interview scheduling with candidate confirmation, rescheduling, cancellation, completion, and overlap prevention
- Recruiter workspace permissions, applicant assignments, side-by-side candidate comparisons, and application inboxes
- Candidate self-service booking from published interview options and versioned interview scorecards
- Recruiter offer drafts with approval or return, followed by role-assigned onboarding tasks after acceptance
- Hiring-stage duration reports and employer appeals of moderation decisions
- Queued interview invitations and lifecycle notifications
- Admin-only platform analytics with compact metrics, six-month growth, recent activity, and latest-user summaries
- Admin user directory management with role updates, account suspension (`suspended_at`), and `EnsureNotSuspended` middleware
- Immutable admin audit history for role changes, suspensions, and reactivations, recorded atomically with each user update
- In-app notification center database channels and endpoints (`GET /notifications`, `PATCH /notifications/{notification}/read`, `POST /notifications/read-all`)
- Search input wildcard escaping (`LikeQuery::escape`) across listings, applications, and admin user directory
- Auth rate limiting with 429 responses (`throttle:login` at 5 attempts/min per email+IP, `throttle:register` at 5 attempts/min per IP)
- Consistent JSON response envelope
- CORS configured for `http://localhost:3000`
- Docker Compose services for Laravel, MySQL, Redis, Mailpit, and the project-level Next.js app
- Pest feature tests for authentication, listings, applications, API envelope behavior, and CORS
- Pest unit and feature tests for admin analytics calculations, authorization, payload privacy, and OpenAPI parity

Frontend routes such as `src/app/(dashboard)/admin/dashboard/page.tsx`, `src/app/(dashboard)/employer/jobs/page.tsx`, and `src/app/(dashboard)/jobseeker/browse/page.tsx` belong in `../frontend`, not in this Laravel `app/` directory.

## Tech Stack

| Area | Technology |
| --- | --- |
| Backend | Laravel 13 |
| PHP | PHP 8.4+ |
| Auth | Laravel Sanctum |
| Roles | `users.role` is the current source of truth |
| Tests | Pest 4 |
| Formatting | Laravel Pint |
| Database | MySQL 8.4 in development, SQLite and PostgreSQL 16 in isolated checks |
| Cache/Queue | Redis |
| Local mail | Mailpit |
| Containers | Docker Compose |

## Project Structure

```text
app/
  Domain/Auth/
    Entities/User.php
    Enums/UserRole.php
    Repositories/UserRepository.php
    ValueObjects/
  Domain/JobListings/
    Entities/JobListing.php
    Enums/
    Repositories/JobListingRepository.php
    ValueObjects/
  Domain/JobApplications/
    Entities/
    Enums/
    Repositories/
    ValueObjects/
  Domain/Interviews/
    Entities/
    Enums/
    Repositories/
    ValueObjects/
  Application/Auth/
    Contracts/
    DTOs/
    Exceptions/
    UseCases/
  Application/JobListings/
    DTOs/
    Exceptions/
    UseCases/
  Application/JobApplications/
    Contracts/
    DTOs/
    Exceptions/
    UseCases/
  Application/Interviews/
    Contracts/
    DTOs/
    Exceptions/
    UseCases/
  Infrastructure/
    Auth/LaravelAuthSession.php
    Persistence/Eloquent/EloquentUserRepository.php
    Persistence/Eloquent/EloquentJobListingRepository.php
    Persistence/Eloquent/EloquentJobApplicationRepository.php
    Persistence/Eloquent/EloquentInterviewRepository.php
    Files/LaravelResumeStorage.php
    Notifications/LaravelJobApplicationNotifier.php
    Notifications/LaravelInterviewNotifier.php
    Security/LaravelPasswordHasher.php
  Http/
    Controllers/Api/Auth/
      AuthenticatedSessionController.php
      RegisteredUserController.php
    Requests/Api/Auth/
      LoginRequest.php
      RegisterRequest.php
    Resources/
      JobListingResource.php
      JobListingSummaryResource.php
      UserResource.php
  Models/
    JobApplication.php
    JobListing.php
    User.php
  Notifications/
  Support/
    ApiResponse.php
bootstrap/
  app.php
config/
  cors.php
database/
  migrations/
  seeders/
    DatabaseSeeder.php
routes/
  api.php
tests/
  Feature/
    ApiFoundationTest.php
    AuthEndpointsTest.php
    JobListingsApiTest.php
  Unit/
    Architecture/CleanArchitectureTest.php
    Auth/AuthUseCasesTest.php
    JobListingUseCasesTest.php
```

## Clean Architecture Flow

Dependencies point inward. Domain and Application code do not import Laravel, Eloquent, HTTP, or Infrastructure classes.

```text
HTTP controller
  -> Application use case
    -> Domain repository / application port
      <- Infrastructure implementation selected by AppServiceProvider
```

Login follows this concrete flow:

```text
LoginRequest
  -> AuthenticatedSessionController
    -> LoginUser
      -> UserRepository -> EloquentUserRepository -> App\Models\User
      -> PasswordHasher -> LaravelPasswordHasher -> Laravel Hash
      -> AuthSession -> LaravelAuthSession -> Laravel Auth + Session
    -> UserResource
```

Public job search follows the same boundary direction:

```text
SearchJobListingsRequest
  -> JobListingController
    -> SearchJobListings
      -> JobListingRepository
        -> EloquentJobListingRepository -> App\Models\JobListing -> MySQL
    -> JobListingSummaryResource
```

`AppServiceProvider` is the backend composition root. Replace an infrastructure implementation there without changing a use case or domain entity.

See `docs/ARCHITECTURE.md` for the module map, entity lifecycles, lock order, DTO and exception conventions, and the boundary checks that enforce them.

## API Base URL

The API prefix is configured in `bootstrap/app.php`:

```text
/api/v1
```

Local Docker URL:

```text
http://localhost:8000/api/v1
```

## Authentication Endpoints

Account registration and email changes enqueue a verification message. Request a fresh message with authenticated `POST /api/v1/auth/email-verification`. Candidates verify before submitting applications and employers verify before publishing listings. Existing unverified accounts can sign in and resend from their workspace.

`POST /api/v1/auth/forgot-password` returns a generic response at every account status. `POST /api/v1/auth/reset-password` consumes the emailed token and invalidates the account's database sessions and API tokens. The email links use the configured `FRONTEND_URL`. The Docker development queue worker delivers them to Mailpit.

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Register a new user and start a session |
| POST | `/api/v1/auth/login` | Log in and regenerate the session |
| GET | `/api/v1/auth/me` | Return the authenticated user |
| PATCH | `/api/v1/auth/profile` | Update the authenticated user's name, email, and optional password |
| POST | `/api/v1/auth/logout` | Log out and invalidate the session |
| GET | `/api/v1/auth/two-factor` | Show whether two-factor sign-in is on, for admins and employers |
| POST | `/api/v1/auth/two-factor` | Check the password and return a new setup key |
| POST | `/api/v1/auth/two-factor/confirm` | Turn it on with a first code and return eight recovery codes once |
| DELETE | `/api/v1/auth/two-factor` | Turn it off with the password and a code |
| GET | `/api/v1/auth/sessions` | List where the account is signed in |
| DELETE | `/api/v1/auth/sessions` | Sign out everywhere except here |
| DELETE | `/api/v1/auth/sessions/{session}` | Sign out one other device |
| GET | `/api/v1/me` | Backward-compatible alias using the same use case and resource |
| GET | `/api/v1/jobseeker/account-closure` | Preview outstanding applications, onboarding tasks, and resume copies |
| POST | `/api/v1/jobseeker/account-closure` | Close a candidate account after password confirmation |
| GET | `/api/v1/employer/account-closure` | Preview open applications, onboarding tasks, published jobs, and team access |
| POST | `/api/v1/employer/account-closure` | Close an employer account after password confirmation |
| GET | `/api/v1/notifications/push` | Return the key a browser needs, or null when push is off |
| POST, DELETE | `/api/v1/notifications/push` | Turn notifications on or off for this device |

For browser-based SPA authentication, request the Sanctum CSRF cookie first:

```text
GET /sanctum/csrf-cookie
```

Then send credentials to `/api/v1/auth/login` with cookies enabled from the Next.js frontend origin.

### Two-factor sign-in

Admins and employers can turn on two-factor sign-in in **Account settings** with any authenticator app. After that, `/auth/login` answers 422 with an error for `twoFactorCode` until the request also carries a code. The answer appears only after a correct password.

- Codes follow RFC 6238. One 30-second step either side is accepted, and each code works once.
- Ten wrong codes in 15 minutes block codes for that account until the time has passed.
- The secret is encrypted with `APP_KEY` and recovery codes are stored as hashes. If `APP_KEY` changes without `APP_PREVIOUS_KEYS`, people must set it up again.
- Someone who lost both the phone and the recovery codes needs an operator. Confirm who they are first, then run:

```bash
php artisan auth:reset-two-factor person@example.com
```

Admins must use it. Until an admin has set it up, every endpoint outside `/auth` and `/me` answers 403 and the website shows only the setup screen. Set `REQUIRE_ADMIN_TWO_FACTOR=false` to switch this off on a development computer.

### Signed-in devices

The list needs `SESSION_DRIVER=database`. It returns a hash in place of the real session ID. Changing the password or turning on two-factor sign-in also signs out every other device.

### Closing an account

Account closure requires a jobseeker session, the current password, and explicit confirmation. Finish or withdraw open applications and complete outstanding onboarding tasks first. On success, existing sessions and credentials lose access. The system removes candidate-authored application content and profile details and preserves hiring outcomes. The scheduler purges queued private resume files every five minutes after checking for remaining references.

An employer account closes under the same conditions. No applicant may be waiting for an answer and no new hire may have open onboarding tasks.

| On closing | What happens |
| --- | --- |
| Published jobs | Closed. Drafts without applicants are deleted |
| Team | Members and invitations are removed. Work assigned to the employer in another team goes back to that team |
| Applicants | Keep their application, its status, and the messages they received, under the company name |
| Private notes, interview feedback, templates, talent pool | Deleted |
| Statistics | Monthly totals stay, without a link to the account: reasons, team size, interview scores, talent pool, templates, and drafts |
| Person | Name, email, sign-ins, two-factor setup, and company profile are removed. The email address can register again |

The optional `reason` is one of `hiring_complete`, `few_applicants`, `not_hiring`, `other_service`, `hard_to_use`, or `other`. The admin dashboard shows the totals. In a month with a single closure, an admin can still work out whose numbers they are, because the closed account keeps its company name and closing date.

### Activity statistics

Activity is stored as totals per Bangkok day. There is no log of what each person did.

| Stored | Where | Contents |
| --- | --- | --- |
| Active accounts | `activity_totals` | Number of jobseekers and employers who used the site that day |
| Job views | `job_view_totals` | Number of views per job and day. A signed-in jobseeker counts once per job and day |
| Last active date | `users.last_active_on` | One date per account, without a time |

Sign-ups, saved jobs, applications, published jobs, first replies, interviews, offers and hires come from the existing tables, so past dates work too. Views and active accounts start on the day of the update.

- Jobseekers who turned off view history are not in either total, and their last active date is removed. Closing an account removes the date as well.
- The public job page sends one request per tab and day, without anything about the visitor and without starting a session. A person who first looks as a guest and then signs in counts twice.
- Employers see totals for their own jobs, never who viewed them.
- An admin can open one account and sees its last active date and its number of jobs or applications. This never shows which jobs the person viewed, and each opening is written to the audit log.
- A first reply is the first time the employer moved the application to another stage, planned an interview or wrote a message.

| Method | Endpoint | Who |
| --- | --- | --- |
| GET | `/api/v1/admin/activity?from=&to=` | Admin |
| GET | `/api/v1/admin/users/{user}/activity` | Admin |
| GET | `/api/v1/employer/workday/analytics/views?from=&to=` | Employer or team member with access to applications |
| GET | `/api/v1/jobseeker/activity-summary?days=30` | Jobseeker, own numbers |
| POST | `/api/v1/job-listings/{jobListing}/views` | Guests |

### Company logos

An uploaded logo is resized to at most 320 × 320 pixels and stored as WebP, without the location and camera details that photos can carry. Animated WebP pictures are refused. Logos uploaded before this change stay as they are until this command runs once:

```powershell
docker compose exec laravel-api php artisan logos:shrink
```

It keeps a logo that is already small or cannot be read, and it can run again safely.

### Notifications on phones and computers

People can install the site as an app and turn on notifications for each device under **Notifications**. New in-app notifications then also appear there, with the same preferences and quiet hours.

Create a key once and give it to the API and the queue worker. Without a key the option stays hidden.

```bash
php artisan push:key
```

- The push carries no text. The device reads the newest notification with its own sign-in, so Google, Apple, Mozilla, and Microsoft never see it.
- The server only calls the push services of these four. A device that no longer exists is removed.
- Browsers need HTTPS, except on `localhost`. On an iPhone or iPad the site must be on the Home Screen first.

## Administration Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/v1/admin/dashboard` | Admin | Return compact platform metrics, user distribution, six UTC growth buckets, closed employer accounts by month, recent activity, and latest users |
| GET | `/api/v1/admin/audit-entries` | Admin | Paginate/filter immutable admin action history by actor/target search and action type |
| GET | `/api/v1/admin/users` | Admin | Paginate and filter the platform user directory by `search`, `role`, `status`, `page`, and `perPage` |
| PATCH | `/api/v1/admin/users/{user}` | Admin | Change a user's role or suspension state and write the corresponding audit entry in the same database transaction |

The analytics response excludes passwords, tokens, database internals, and full model payloads. Counts and trends are calculated server-side; a `null` `changePercent` means the current comparison period has data while the previous period was zero. Audit rows retain actor and target name/email snapshots while nullable user foreign keys use `nullOnDelete`, so history remains intelligible after account deletion.

## Job Listing Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/v1/job-listings` | Public | Search published listings (supports `savedOnly=true` for authenticated jobseekers) |
| GET | `/api/v1/job-listings/{id}` | Public | Get one published listing |
| GET | `/api/v1/job-listings/{id}/similar` | Public | Up to four open jobs of the same category. The same location counts most, then a salary range that overlaps |
| GET | `/api/v1/salary-insights` | Public | Typical advertised salaries by category, and by location with `category` |
| GET | `/api/v1/jobseeker/followed-companies` | Jobseeker | List the companies the jobseeker follows |
| PUT, DELETE | `/api/v1/jobseeker/followed-companies/{company}` | Jobseeker | Follow or unfollow a company |
| GET | `/api/v1/jobseeker/online-resume` | Jobseeker | Read the whole online resume |
| PUT | `/api/v1/jobseeker/online-resume/{section}` | Jobseeker | Save `personal`, `about`, `skills`, `languages`, `tests` or `desiredJob` |
| PUT, DELETE | `/api/v1/jobseeker/online-resume/{list}/{uuid}` | Jobseeker | Save or remove one entry of `work`, `education` or `extras`, up to 20 in each. The browser picks the ID, so a repeated request does not add a second entry |
| GET, POST, DELETE | `/api/v1/jobseeker/online-resume/photo` | Jobseeker | Read, replace or remove the profile picture. PNG, JPEG or WebP up to 2 MB, stored as a small WebP file without hidden data |
| GET, PUT | `/api/v1/jobseeker/profile-sharing` | Jobseeker | Choose who can see the career profile (`private`, `employers`, `everyone`) and which saved resume to share |
| GET | `/api/v1/people`, `/api/v1/people/{person}` | Verified email | Search and read the profiles shared with this account |
| GET | `/api/v1/people/{person}/photo` | Verified email | Show the picture of a shared profile |
| GET | `/api/v1/people/{person}/resume` | Verified email | Download the shared resume after its virus scan |
| GET, POST | `/api/v1/employer/people/{person}/messages` | Employer, verified email | List open jobs, or write once per job to a jobseeker |
| GET | `/api/v1/jobseeker/saved-jobs` | Jobseeker | List the signed-in candidate's saved job listing IDs |
| POST | `/api/v1/jobseeker/saved-jobs/{id}` | Jobseeker | Bookmark a published job listing |
| DELETE | `/api/v1/jobseeker/saved-jobs/{id}` | Jobseeker | Remove a bookmarked job listing |
| GET | `/api/v1/employer/job-listings` | Employer | List the signed-in employer's listings with keyword search (`search`), applicant/shortlisted counts, and status counts |
| GET | `/api/v1/employer/job-listings/{id}` | Owner employer | Get one owned listing for editing |
| POST | `/api/v1/employer/job-listings` | Employer | Create a draft listing |
| POST | `/api/v1/employer/job-listings/import` | Employer | Check a CSV file, and with `save` store its jobs as drafts |
| POST | `/api/v1/employer/job-listings/{id}/keep-open` | Owner employer | Confirm that a listing without a closing date is still open |
| PUT | `/api/v1/employer/job-listings/{id}` | Owner employer | Update an open listing |
| POST | `/api/v1/employer/job-listings/{id}/publish` | Owner employer | Publish a draft listing |
| POST | `/api/v1/employer/job-listings/{id}/close` | Owner employer | Close a listing |
| POST | `/api/v1/job-listings/{id}/applications` | Jobseeker | Apply once to a published listing |
| GET | `/api/v1/jobseeker/applications` | Jobseeker | List the signed-in candidate's application history and counts (supports `search` and `jobListingId`) |
| PATCH | `/api/v1/jobseeker/applications/{id}/withdraw` | Applicant | Withdraw an active application |
| GET | `/api/v1/job-applications/{id}` | Applicant or owner employer | Read application details, next action, and paginated timeline |
| PATCH | `/api/v1/jobseeker/applications/{id}/offers/{offer}` | Applicant | Accept or decline the current job offer |
| GET | `/api/v1/job-applications/{id}/offers` | Applicant or owner employer | List paginated offer versions, newest first |
| GET | `/api/v1/employer/job-listings/{id}/applications` | Owner employer | Review paginated applications, keyword search (`search`), and status counts |
| PATCH | `/api/v1/employer/applications/{id}/status` | Owner employer | Move an application through the hiring lifecycle |
| POST | `/api/v1/employer/applications/{id}/offers` | Owner employer | Send an offer to a shortlisted applicant |
| PATCH | `/api/v1/employer/applications/{id}/offers/{offer}/revoke` | Owner employer | Withdraw the current pending offer |
| GET | `/api/v1/job-applications/{id}/resume` | Applicant or owner employer | Download an attached private resume |
| POST | `/api/v1/employer/applications/{id}/interviews` | Owner employer | Schedule a shortlisted candidate |
| GET | `/api/v1/employer/interviews` | Employer | List the signed-in employer's interviews with unfiltered status counts |
| PATCH | `/api/v1/employer/interviews/{id}/reschedule` | Owner employer | Replace the schedule and require confirmation again |
| PATCH | `/api/v1/employer/interviews/{id}/cancel` | Owner employer | Cancel an active interview |
| PATCH | `/api/v1/employer/interviews/{id}/complete` | Owner employer | Complete a confirmed interview after its end time |
| PATCH | `/api/v1/employer/interviews/{id}/no-show` | Owner employer | Record a no-show for a confirmed interview at or after its end time |
| GET | `/api/v1/jobseeker/interviews` | Jobseeker | List the signed-in candidate's interviews with unfiltered status counts |
| PATCH | `/api/v1/jobseeker/interviews/{id}/confirm` | Candidate | Confirm a scheduled interview |
| PATCH | `/api/v1/jobseeker/interviews/{id}/decline` | Candidate | Decline an upcoming interview and release the reserved time |
| POST | `/api/v1/jobseeker/interviews/{id}/reschedule-requests` | Candidate | Propose a different future time |
| PATCH | `/api/v1/employer/interviews/{id}/reschedule-requests/{requestId}` | Owner employer | Accept or reject the current proposal |

Search query parameters are `keyword`, `location`, `employmentTypes[]`, `salaryCap`, `category`, `sort`, `page`, and `perPage`. `sort` accepts `newest` or `salary_desc`; `perPage` is capped at 50.

#### Keywords with typing mistakes

A keyword is searched in the title, category and employer name. When that finds nothing, the search runs once more with three changes: words that no open job contains are replaced by the closest word that one does, Thai words written together are separated, and the location is searched as well. One mistake is allowed in a word of four to seven letters and two in a longer one. Numbers are never changed. `correctedKeyword` holds the new spelling, so the page can say what it searched for. A search that finds jobs as typed is not changed and costs nothing extra. Saved-search messages use the keyword as typed.

#### Jobs that stay open

An employer is asked about a published listing without a closing date 30 days after it was published or last confirmed. The answers are to keep it open for 30 more days, to set a closing date or to close it. After 14 days without an answer, the employer list marks it as **May be out of date**. It is never closed automatically. The email follows the job deadline preference, which is off by default.

#### Followed companies

Followers get at most one message per company and Bangkok day, for jobs that are published for the first time. The channels follow the job deadline preferences.

#### Import from CSV

A file can hold 100 jobs and 2 MB. Required columns are `Title`, `Description`, `Location`, `Job type`, `Category`, `Minimum salary` and `Maximum salary`. `Work mode`, `Openings` and `Closing date` are optional. Commas and semicolons work as separators, the text can be UTF-8 or the Thai Windows encoding, and years can be in the Thai calendar. Each row follows the rules of the normal form. With `save`, either all rows become drafts or none does.

#### Salary information

Every full job published in the last 12 months counts with the middle of its advertised range. The answer has the median and the range that half of the jobs fall in, rounded to THB 500. A group is shown only with at least 5 jobs from 3 companies, and only when no company has more than half of them. Part-time jobs and internships are left out. The numbers are renewed once an hour.

The employer collection accepts optional `status` (`draft`, `published`, or `closed`), `search` (matches title, location, or category), `page`, and `perPage` query parameters. Its compact payload contains `items`, `pagination`, and unfiltered `counts` for the employer's total, draft, published, and closed listings.

Create and update payload:

```json
{
  "title": "Senior Backend Engineer",
  "description": "Build reliable payment services and mentor the engineering team.",
  "location": "Remote",
  "employmentType": "remote",
  "category": "IT",
  "salaryMinimum": 90000,
  "salaryMaximum": 150000
}
```

List responses intentionally omit `description`, `employerId`, and internal status fields. Detail and employer mutation responses return the full documented resource.

Application submission is `multipart/form-data`:

```text
coverLetter: I have five years of experience building reliable backend services and working with product teams.
resume: candidate-resume.pdf (optional, PDF only, maximum 5 MB)
```

The cover letter must contain 50–5,000 characters. Resume bytes are stored on Laravel's private local disk; API payloads expose only availability, original name, and size. A jobseeker can apply only once to a published listing. Candidate and employer application queries accept `status`, `page`, and `perPage`; `status` accepts `submitted`, `reviewing`, `shortlisted`, `rejected`, `hired`, or `withdrawn`. The applicant withdraws their application or becomes hired by accepting an offer.

An employer can send one pending offer per shortlisted application with `terms` of up to 3,000 characters. `expiresAt` accepts a future ISO 8601 timestamp with an explicit offset and defaults to seven days from sending. At that instant a pending offer becomes `expired`. The applicant replies with `decision: accept` or `decision: decline` for the current pending offer ID. Acceptance marks the application `hired` and cancels its scheduled and confirmed interviews in the same transaction. Declining, expiry, or employer withdrawal retains the shortlist and allows an employer to issue new terms. Rejecting or withdrawing the application cancels its pending offer.

Both participants can read each offer version in history with its own terms, status, and timestamps. Previously stored offers migrate without a deadline. The older schema stored one offer per application, so the migration copies the last available version. Email and in-app notices announce sending, decisions, and employer withdrawal. Participants read the full terms in their authenticated application pages.

Application detail lists recruitment events from newest to oldest in pages of 10. It includes application status changes, interview lifecycle events, and offer milestones. The next action identifies its participant and includes an interview time or an offer deadline when relevant. Installations with older applications backfill only milestones supported by their recorded timestamps. The endpoint is private and can be read by the applicant and the owner employer.

Status updates use:

```json
{
  "status": "reviewing"
}
```

Employer transitions are `submitted → reviewing|shortlisted|rejected`, `reviewing → shortlisted|rejected`, and `shortlisted → rejected`. Candidates can withdraw from `submitted`, `reviewing`, or `shortlisted`. Accepting an offer moves the application from `shortlisted` to `hired`. `hired`, `rejected`, and `withdrawn` are terminal.

Employer listing writes accept an optional `hiringTarget` of one or more openings. Existing listings and a target of `null` have no limit. An update that omits the field keeps the current target. Employer list and detail responses return the target and `hiredCount`. Setting a published listing's target to the current number of hires closes it immediately. The final accepted offer and automatic closure commit together. When all openings are filled, new applications and offers are blocked, and candidates with pending offers can still decline them.

Signed-in jobseekers can send one confidential report per available listing through `POST /api/v1/job-listings/{id}/reports`. The report stores the title and description that were visible at submission. Moderators use `/api/v1/admin/job-listing-reports` to review reports and record a dismissal, hide, or restoration with a reason. Each decision is retained with the administrator and time. A hidden listing is unavailable in public search, saved jobs, and new applications. Restoration preserves the employer's publication status, and existing applications remain accessible to their participants.

Candidates manage named search filters through `/api/v1/jobseeker/saved-searches`. Digests are opt-in and appear in Notifications when new public listings match. The `scheduler` Compose service runs the digest command at 08:00 Asia/Bangkok. Each search can produce one digest per day, and a unique delivery record prevents the same listing from being included again for that search. The command checks undelivered listings since opt-in so the next run can pick up matches after downtime. To run it manually, use `docker compose exec scheduler php artisan jobs:saved-search-digests`.

Submitting and withdrawing notify the listing's employer. Employer status changes notify the candidate. These notifications implement Laravel's queued notification contract and are processed by the `queue-worker` Compose service.

New application, interview, and offer notifications link to the related application in both the notification center and email. Email links use `FRONTEND_URL`. The frontend retains the destination through sign-in, and the application API checks that the signed-in viewer is the applicant or the listing owner. Previously stored notifications continue to use their saved destinations.

### Inspect and retry notification deliveries

Laravel queues mail and in-app delivery separately. The Redis worker makes up to three attempts, with 15- and 60-second spacing for application notifications. A terminal failure records a `notification.delivery_failed` warning with the queue UUID, notification class, exception type, and queue name. Use the failed UUID to replay the failed job after the underlying service recovers.

```sh
docker compose logs queue-worker
docker compose exec queue-worker php artisan queue:failed
docker compose exec queue-worker php artisan queue:retry <failed-job-uuid>
```

Replayed in-app jobs reuse the original notification ID and preserve its read time. A mail retry sends the email channel again. If the mail server accepted a message before the worker lost its acknowledgement, the mail server can receive a second copy.

Public search, detail, bookmarking, and applications require a published listing owned by an active employer. Suspending an employer hides its published listings until the account is reactivated. Publication status and application history are retained.

## Recruiting Workflow Endpoints

Paths in this table are relative to `/api/v1`. See the OpenAPI contract for request fields and response schemas.

| Workflow | Endpoints |
| --- | --- |
| Interview time options and booking | `GET /job-applications/{jobApplication}/times`, `POST /job-applications/{jobApplication}/times`, `POST /job-applications/{jobApplication}/times/{choice}` |
| Interview rubric and scores | `GET /employer/interviews/{interview}/scorecard`, `POST /employer/interviews/{interview}/scorecard/rubric`, `POST /employer/interviews/{interview}/scorecard` |
| Offer approval | `GET /employer/applications/{jobApplication}/approval`, `POST /employer/applications/{jobApplication}/approval`, `POST /employer/applications/{jobApplication}/approval/{approval}` |
| Onboarding after acceptance | `GET /job-applications/{jobApplication}/onboarding`, `POST /job-applications/{jobApplication}/onboarding/{task}` |
| Employer onboarding template | `GET /employer/onboarding-template`, `PUT /employer/onboarding-template` |
| Applicant comparison and stage durations | `GET /employer/job-listings/{jobListing}/comparison`, `GET /employer/job-listings/stage-durations` |
| Moderation appeals | `GET /employer/job-listings/appeals`, `POST /employer/job-listings/appeals/{decision}`, `GET /admin/moderation-appeals`, `POST /admin/moderation-appeals/{decision}` |
| Application inbox | `GET /job-applications/inbox` |

These routes require Sanctum authentication. Recruiting workspace permissions apply to the relevant listing or application actions, and the moderation controllers enforce the roles allowed to submit or resolve appeals.

## Interview Scheduling Contract

Schedule and reschedule requests normalize timestamps with offsets to UTC before checking conflicts or storing the slot. Withdrawal, rejection, and job offer acceptance cancel the application's scheduled and confirmed interviews in the same transaction. The participants receive cancellation notifications, and completed interviews remain in history.

Only a shortlisted application can be scheduled. Schedule and reschedule requests use an ISO 8601 instant plus the candidate-facing IANA timezone:

```json
{
  "scheduledAt": "2026-11-02T03:00:00.000Z",
  "durationMinutes": 60,
  "timezone": "Asia/Bangkok",
  "location": "https://meet.example/interview",
  "notes": "Prepare to discuss one recent system design."
}
```

`durationMinutes` accepts 15–480, `location` is limited to 255 characters, and `notes` is optional with a 2,000-character limit. Listing endpoints accept `status`, `page`, and `perPage`. Status accepts `scheduled`, `confirmed`, `cancelled`, `completed`, `declined`, and `no_show`. The list includes `items`, `pagination`, and unfiltered counts per status plus `total` for the signed-in participant.

The response is an explicit resource rather than an Eloquent model. It contains `jobApplicationId`, compact job/employer/candidate objects, UTC `scheduledAt` and `endsAt`, the original IANA `timezone`, location, notes, status, lifecycle timestamps, and audit timestamps. Passwords, model internals, and tokens are never returned.

Employer and candidate active schedules are protected with half-open overlap rules: an existing interval conflicts when `existingStart < requestedEnd` and `existingEnd > requestedStart`. Back-to-back interviews are allowed. Participant rows are locked in a stable order when the interview is created to close the concurrent scheduling race. MySQL cannot express this cross-row time-range rule as a normal constraint, so the application and repository enforce it transactionally.

At or after the scheduled end, the owner employer can mark a confirmed interview `completed` or `no_show`. For a no-show the API records `noShowAt`, updates the schedule for both parties, and notifies the candidate. The application retains its current stage. Repeating the no-show request returns the same recorded time. Scheduled and confirmed interviews can be cancelled or rescheduled. Rescheduling returns the interview to `scheduled` for fresh candidate confirmation.

Candidates can decline an upcoming interview or submit one pending reschedule request at a time. Declining releases the slot and keeps the original job application active. The optional `rescheduleProposal` includes the most recent request ID, `scheduledAt`, IANA `timezone`, optional `reason` (up to 1,000 characters), `status`, and request and resolution timestamps. The employer submits `decision` as `accept` or `reject`. The interview keeps its original slot while the request is pending or rejected. Acceptance checks both calendars transactionally and returns the interview to `scheduled` for a fresh confirmation. Both parties can see the decision in their interview schedule.

## Public search benchmark

The relevance search accepts multiple space-separated terms across the job title, category, and employer. It ranks a matching title phrase ahead of titles containing all terms, then uses publication time to break ties. The API fixture includes a mixed Thai and English phrase and tests that partial matches are excluded. The timing table below predates this change.

The 10 December reassessment seeded a separate MySQL 8.0.46 database with 50,012 synthetic listings and used the same rows before and after replacing the correlated employer-name lookup. Each search warmed up once and ran 20 times. Counts and all ten first-page IDs matched exactly for each query. Timings include pagination and facets. The Thai-only p95 increased in this run.

| Relevance query | Matches | p50 ms before → after | p95 ms before → after |
| --- | ---: | ---: | ---: |
| `Backend Engineer` | 4,035 | 309.6 → 211.6 | 364.2 → 247.1 |
| `วิศวกรซอฟต์แวร์ อาวุโส` | 4,035 | 312.0 → 206.0 | 342.2 → 441.1 |
| `วิศวกรซอฟต์แวร์ React` | 4,706 | 301.6 → 260.4 | 397.7 → 289.8 |
| `Telemetry Specialist` | 4,033 | 298.1 → 198.1 | 359.1 → 215.0 |

On 9 December 2026, the public search use case ran against a disposable MySQL 8.0.46 database with 50,012 listings and 32,014 visible results. The fixture included 150 synthetic employers, mixed listing statuses and deadlines, five locations, seven categories, and both common and rare search terms. After `ANALYZE TABLE job_listings, users`, each case ran once to warm up and then 20 times serially. Times cover the Laravel search use case, including the page count and facets.

| Search | Matches | p50 ms | p95 ms |
| --- | ---: | ---: | ---: |
| Newest, page 1 | 32,014 | 249 | 359 |
| `Engineer`, relevance | 8,856 | 254 | 292 |
| `Telemetry Specialist`, relevance | 329 | 254 | 340 |
| `Engineer`, Bangkok, full-time, up to THB 75,000, last 30 days | 12 | 266 | 321 |
| Bangkok, full-time, up to THB 75,000, salary descending | 603 | 176 | 194 |
| Newest, page 800 | 32,014 | 285 | 359 |

`EXPLAIN ANALYZE` on the emitted count and page SQL showed MySQL walking employers and using `job_listings_employer_id_status_index`, then sorting by date or the relevance expression. The unfiltered page performed 32,014 company-profile lookups in the projection. Every search also queried both facet lists. The measurements identify the cost of scanning broad matches and repeatedly loading facets. Search ranking, filtering, and indexes were kept as measured pending a latency target and real traffic distribution.

The sitemap uses `GET /job-listings/sitemap`, which selects visible IDs in one query using the same eligibility scope as public search. For this fixture it returned all 32,014 IDs in a 185,007-byte JSON response, skipping hundreds of search page, count, and facet requests. Across 20 serial localhost HTTP requests measured with `curl`, the feed took 427 ms p50 and 500 ms p95.

### Time the busiest requests

`bash scripts/measure-latency.sh` from the repository root starts a separate MySQL, Redis and API with 10,000 synthetic jobs, times fifteen requests with four users for 30 seconds, and removes everything again. It prints the response sizes and P50, P95 and P99. Compare runs only when they were made on the same idle computer. The [Batch P report](../docs/BATCH_P_PERFORMANCE.md) compares the times before and after the faster search. After Batch Q, one run on 26 December 2026 gave:

| Request | P50 ms | P95 ms |
| --- | ---: | ---: |
| Job search | 41 | 68 |
| Job search with a keyword | 81 | 116 |
| Job search with a typing mistake | 123 | 171 |
| Job search in Thai without spaces | 79 | 134 |
| Job search without results | 47 | 68 |
| Similar jobs | 32 | 43 |
| Salary information, from the cache | 9 | 12 |

In Batch P the first two took 39 and 77 ms. A typing mistake needs two searches, where it used to find nothing.

## OpenAPI Contract

The dependency-free OpenAPI 3.1 contract is available while the API is running:

```text
GET http://localhost:8000/api/v1/openapi.json
```

The document covers authentication, admin analytics, job listings, applications, private resume downloads, interviews, request validation, response resources, pagination, lifecycle enums, and Sanctum session/CSRF security. `OpenApiContractTest` verifies that every Laravel API route is documented and that public resource fields and domain enum values stay synchronized.

The repository does not include an interactive Swagger UI package. Adding one remains optional because the OpenAPI JSON can already be imported into Swagger Editor, Postman, Insomnia, or a client generator without adding a production dependency.

## Response Format

Successful responses use:

```json
{
  "success": true,
  "data": {},
  "message": "Operation successful.",
  "errors": null
}
```

API exceptions are normalized to:

```json
{
  "success": false,
  "data": null,
  "message": "Request failed.",
  "errors": null
}
```

## Auth Payloads

Registration requires `name`, `email`, `password` and `password_confirmation`. Allowed public roles are `employer` and `jobseeker`. See the [registration request](app/Http/Requests/Api/Auth/RegisterRequest.php) for optional fields.

Login uses `email` and `password`, with `twoFactorCode` when challenged. Credentials are omitted from these examples. See [two-factor sign-in](#two-factor-sign-in).

User API resources return:

```json
{
  "id": 1,
  "name": "Admin User",
  "email": "admin@example.invalid",
  "role": "admin",
  "createdAt": "2026-05-20T00:00:00.000000Z"
}
```

## Demo Accounts

For the standard local seed, see [DatabaseSeeder](database/seeders/DatabaseSeeder.php) for the synthetic admin, employer and jobseeker accounts and sample listings. Credentials are omitted here. Use only a disposable local database. The [bilingual demo](#bilingual-local-demo) has its own seed and database.

## Local Setup

### With Docker

Follow the [root Docker setup instructions](../README.md#local-docker-setup) to configure the environment and start the services. The API applies pending migrations each time it starts. Demo data can be added with `docker compose exec laravel-api php artisan db:seed --no-interaction`.

Services from `docker-compose.yml`:

| Service | URL / Port |
| --- | --- |
| Laravel API | `http://localhost:8000` |
| Queue worker | Background process; no host port |
| Next.js app | `http://localhost:3000` |
| MySQL | `localhost:3306` |
| Redis | `localhost:6379` |
| Mailpit UI | `http://localhost:8025` |

The `nextjs-app` Docker service is configured at the project root and builds from `./frontend`. Keep React/Next.js files in that directory.

### Without Docker

```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --no-interaction
php artisan serve
```

If you also need frontend assets for Laravel Vite:

```bash
npm install
npm run dev
```

### Reset a disposable demo database

Use this command only when you intend to delete all tables and rebuild the local demo database.

```bash
docker compose exec laravel-api php artisan migrate:fresh --seed --no-interaction
```

### Back up and restore applications and resumes

A staging server backs itself up. The `backup` container in `docker-compose.staging-release.yml` copies the database and the private files every day at 02:30 UTC. It restores each copy into a separate, temporary database to prove that it works, and only then deletes copies older than 14 days. `docker compose ps` shows the container as unhealthy when the last good copy is more than 26 hours old.

| Setting | Purpose | Default |
| --- | --- | --- |
| `STAGING_BACKUP_DIR` | Folder for the copies | A Docker volume |
| `STAGING_BACKUP_TIME` | Time of day, in UTC | `02:30` |
| `STAGING_BACKUP_KEEP_DAYS` | Days to keep a copy | `14` |

#### Copies at another place

Backups on the same server do not survive the loss of that server. Add these lines to the staging settings file to send every backup to a storage service as well. Any service with the S3 protocol works, such as Cloudflare R2, Backblaze B2 or Amazon S3. Each backup is encrypted on the server before it leaves.

| Setting | Value |
| --- | --- |
| `BACKUP_COPY_URL` | `https://storage-address/bucket` or `https://storage-address/bucket/folder` |
| `BACKUP_COPY_KEY_ID`, `BACKUP_COPY_SECRET` | An access key for this bucket that can write, read and list. It needs no right to delete |
| `BACKUP_COPY_PASSWORD` | Encrypts the copies. At least 20 characters, for example from `openssl rand -hex 24` |
| `BACKUP_COPY_REGION` | Only for services that need one, such as Amazon S3. Default `auto` |

- **Keep `BACKUP_COPY_PASSWORD` and the settings file somewhere other than the server.** Without the password nobody can open the copies, and without `APP_KEY` encrypted data in the database stays unreadable.
- A copy that fails is tried again every hour and never delays the next backup. The `backup` container turns unhealthy when no copy arrived for 26 hours.
- The server never deletes a copy, so somebody who breaks into the server cannot ask it to. Let the storage service delete old files with a lifecycle rule.
- One backup can be at most 5 GB.

`copies` lists what is at the other place. On a new server with the same settings, `fetch` downloads one copy, decrypts it and test-restores it. Then restore it like any other backup:

```bash
compose exec backup bash /backup.sh copies
compose exec backup bash /backup.sh fetch 20261225T023000Z
```

`bash scripts/practise-release.sh` practises all of this on your own computer with a small stand-in storage service.

#### Restore


Run these from a checkout on the server, with the paths of your own server:

```bash
export STAGING_SETTINGS_FILE=/srv/jobboard/settings.env STAGING_BACKUP_DIR=/srv/jobboard/backups
read -r STAGING_BACKEND_IMAGE STAGING_FRONTEND_IMAGE < /srv/jobboard/state/current
export STAGING_BACKEND_IMAGE STAGING_FRONTEND_IMAGE
compose() { docker compose -f docker-compose.staging-release.yml -p jobboard-staging "$@"; }

compose exec backup bash /backup.sh now
compose exec backup bash /backup.sh list

# Go back to a copy. Use a name from the list.
name=20261225T023000Z
compose stop laravel-api queue-worker scheduler
compose exec backup bash /backup.sh restore "$name"
compose exec -T backup cat "/backups/$name/private-files.tar.gz" | compose run --rm --no-deps --user root -T laravel-api tar -xzf - -C storage/app
compose start laravel-api queue-worker scheduler
```

For any other setup, copy by hand. Take the MySQL dump and the private-file archive while writes are paused. Stop the API, queue worker, and scheduler on the source project before taking both snapshots. Keep the application key and environment configuration with the recovery instructions and protect the backup files as private candidate data.

Run `bash scripts/test-jobboard-recovery.sh` from the repository root for an automated recovery drill with synthetic data. The drill creates isolated source and target Docker projects, restores the MySQL dump and private-file archive, compares the PDF checksum, and verifies that an unrelated authenticated account receives HTTP 403. It uses loopback ports 8112 and 8113 by default. Set `RECOVERY_SOURCE_PORT` or `RECOVERY_TARGET_PORT` to use different ports.

Run the commands below from the repository root with distinct Compose project names in `source` and `target`. Restore into an empty, disposable target first.

```bash
docker compose -p "$source" stop laravel-api queue-worker scheduler
docker compose -p "$source" exec -T mysql sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -u root --single-transaction --no-tablespaces --set-gtid-purged=OFF "$MYSQL_DATABASE"' > database.sql
docker compose -p "$source" run --rm --no-deps -T laravel-api tar -czf - -C storage/app/private . > private-files.tar.gz

docker compose -p "$target" up -d --wait mysql
docker compose -p "$target" exec -T mysql sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -u root "$MYSQL_DATABASE"' < database.sql
docker compose -p "$target" run --rm --no-deps --user root -T laravel-api sh -ec 'mkdir -p storage/app/private && tar -xzf - -C storage/app/private' < private-files.tar.gz
docker compose -p "$target" up -d --wait laravel-api
```

Give the target Compose project a separate backend mount, including a separate private storage directory, and use separate host ports when both projects run on one machine. After restoration, download a known attachment as the listing owner, compare its checksum with the original, and verify that an unauthorized session cannot download it.

For submitted resumes, `RESUME_RETENTION_DAYS` sets the age threshold from the date an application became hired, rejected, or withdrawn. The default is 365 days. An admin reviews eligible attachments in **Operations → Resume retention** and confirms each removal. The application stays in the system with an audit record. A file referenced by another application, draft, or resume library entry is excluded from removal.

New PDF resumes and application message attachments stay in private storage while the scheduler runs `files:scan-private`. Keep the scheduler, Laravel API, and worker on the same private storage volume. ClamAV runs on the internal Compose network at `tcp://clamav:3310`. Deployments can set `PRIVATE_FILE_CLAMD_SOCKET` to a private daemon socket. The API serves a new PDF only after a clean result. A temporary scanner failure is retried after five minutes. Resumes stored before scan tracking continue to use their original download permissions.

The private-file section under Admin Operations shows queue count, oldest wait, and the latest completed scan among retained files. A retry queues the selected unavailable scan for the next scheduler pass. Record IDs in Operations are independent of the private storage paths.

Recruiter Workday accepts the `listing`, `recruiter`, `stage`, and `overduePage` query parameters for SLA review. A `recruiter` value of zero selects applications without an assignee. The hourly `applications:send-sla-reminders` command sends an in-app alert within 24 hours of the SLA deadline and a separate alert once overdue. Each alert is recorded once per assignee and stage entry.

## Testing

Run the test suite:

```bash
php artisan test --compact
```

Run the backend suite from the repository root in an isolated Docker test container.

```bash
docker compose --profile test run --rm backend-test
```

The `backend-test` profile loads `backend/.env.testing` before Laravel boots and uses in-memory SQLite. Do not run `php artisan test` inside the long-running `laravel-api` service because its development MySQL environment is already inherited by that process.

Run a focused auth test from the repository root.

```bash
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=AuthEndpointsTest
```

Current tests cover:

- Login with Sanctum session credentials
- Invalid login validation response
- Registration and logout
- Protected API JSON envelope when unauthenticated
- CORS credentials for `http://localhost:3000`
- Public job search, detail visibility, filters, compact response shape, and pagination
- Employer owner-scoped list/detail, status counts, create, update, publish, close, role, and salary validation
- Job listing domain lifecycle and use cases
- Jobseeker application submission, duplicate prevention, employer ownership, applicant filtering/counts, and status transitions
- Candidate history, withdrawal authorization/lifecycle, private resume validation/download, and notification dispatch
- Interview role/ownership boundaries, validation, compact response contract, overlap handling, lifecycle transitions, pagination, and queued notification dispatch
- [Interview slot reservations](tests/Feature/InterviewChoicesApiTest.php) cover expired choices, employer and candidate overlap, repeat requests that return the original interview, and rejection of a second active booking.
- Admin authorization, aggregate calculations, compact response shape, sensitive-field exclusion, six-month growth buckets, atomic audit recording, audit search/filtering, and snapshot retention after account deletion

Tests use the committed, non-secret `.env.testing` file and the in-memory SQLite connection configured in `phpunit.xml`; they do not require a developer `.env` or silently skip when MySQL is unavailable. Architecture tests enforce the inward dependency rule.

The separate [MySQL concurrency suite](tests/Integration/JobWorkflowConcurrencyTest.php) exercises simultaneous reservations and competing hiring writes. See the [verification snapshot](../README.md#verification-progress) for results from both suites.

On a disposable Compose project with MySQL, Redis, and Mailpit running, the opt-in [mail delivery smoke test](tests/Integration/RedisMailDeliveryTest.php) starts a separate worker on a unique queue. It verifies successful SMTP delivery and retries a failed mail job by UUID while preserving the in-app notification and its read state.

```bash
docker compose -p "$project" exec -T -e APP_ENV=testing -e JOBBOARD_REDIS_MAIL_SMOKE=1 laravel-api vendor/bin/pest --configuration phpunit.mysql.xml tests/Integration/RedisMailDeliveryTest.php
```

## Frontend Integration Notes

The Next.js app should call this API with credentials enabled.

The [redirect policy](../frontend/src/features/auth/domain/navigation/roleNavigation.ts) accepts the team invitation route or an allowed same-origin dashboard destination. Otherwise the defaults are [admin dashboard](<../frontend/src/app/(dashboard)/admin/dashboard/page.tsx>), [employer listings](<../frontend/src/app/(dashboard)/employer/jobs/page.tsx>) and [jobseeker browse](<../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx>). The API independently checks access.

## Production Monitoring

The API writes these events to the `monitoring` log channel:

| Event | Level | When |
| --- | --- | --- |
| `http.server_error` | error | A response has status 500 or higher |
| `queue.job_failed` | error | A queued job has used its last attempt |
| `notification.delivery_failed` | warning | A queued notification has used its last attempt |
| `database.slow_query` | warning | A query takes `DB_SLOW_QUERY_MS` or longer (1000 by default, 0 turns it off) |
| `database.transaction_conflict` | warning | A transaction hits a deadlock or lock timeout. `retrying` shows whether it runs again |

Events leave out request data, query values and exception messages. Laravel's normal exception log still contains full messages, so keep that log private.

Events go to `LOG_CHANNEL` unless `MONITORING_STACK` is set. For Slack alerts on errors, set `MONITORING_STACK=stderr,slack`, `LOG_SLACK_WEBHOOK_URL` and `LOG_SLACK_LEVEL=error`. Then send a test alert from the API container:

```bash
php artisan tinker --execute "Log::channel('monitoring')->error('test.alert')"
```

Each alert gets one attempt of up to three seconds. If Slack does not accept it, the container log shows `Slack alert not delivered` with the reason, and the request continues.

## Current Limitations

Candidate closure retires the account, scrubs application content and queues resume cleanup. Historical application records remain. See [closure and retention](../docs/concepts/closure.md). External OAuth sign-in is outside the current authentication flow.
