# JobBoard Full Stack

JobBoard lets candidates find work and employers manage a hiring round from publication to onboarding. A candidate can see an offer and its deadline while a recruiter keeps private notes and an administrator reviews reported listings.

[Follow Mali’s application](docs/concepts.md) · [Learning guides](#learning-guides) · [Docker setup](#local-docker-setup) · [API](backend/README.md) · [Frontend](frontend/README.md) · [Verification](docs/TASK_LOG.md#documentation-review)

[![From choosing a listing to an interview and a new job](docs/architecture/hiring-journey.png)](docs/architecture/hiring-journey.png)

## Current work

This branch holds the work up to [Batch R](docs/NEXT_TASKS.md#batch-r). The learning guides describe the features up to Batch N, and their code excerpts match this branch. See the [backlog](docs/NEXT_TASKS.md#batch-n) for the owner setup still needed for SonarCloud coverage and the [server checklist](docs/SERVER_CHECKLIST.md) for staging prerequisites. [Batch L](docs/BATCH_L_UI.md) and the [database comparison](docs/BATCH_K_DATABASES.md) record earlier measurements.

## How hiring works

- **Can I apply twice?** A [unique listing and candidate pair](docs/concepts/submission.md) protects the application even when two requests race.
- **Who sees a recruiter’s notes?** [Workspace permissions](docs/concepts/workspace.md) and the separation between [notes](docs/concepts/notes.md) and [messages](docs/concepts/messages.md) matter.
- **Who gets the last place?** [Offer acceptance](docs/concepts/hiring.md) checks capacity under a lock before creating tasks.

[![Development request paths from Next.js through Laravel to storage, mail and file scanning](docs/architecture/system-overview.svg)](docs/architecture/system-overview.svg)

The [Next.js 16 frontend](frontend/README.md#clean-architecture-flow) uses React 19 and TypeScript. A feature connects its screens to use cases and HTTP adapters. The [Laravel 13 backend](backend/docs/ARCHITECTURE.md) runs on PHP 8.4 as one application with five business modules. The [OpenAPI 3.1 contract](backend/resources/openapi.json) describes 229 operations on 180 paths. The [database diagram](docs/architecture/database-erd.svg) and [acceptance sequence](docs/architecture/offer-decision.svg) show how those boundaries affect a hire.

## Learning guides

[Read the business walkthrough](docs/concepts.md) for the decisions in order. These 84 guides include exact source links, diagrams and focused checks.

| Area | Guides |
| --- | --- |
| Access and architecture | [Registration](docs/concepts/registration.md) · [Email verification](docs/concepts/verification.md) · [Session cookies and CSRF](docs/concepts/session.md) · [Two-factor sign-in](docs/concepts/two-factor.md) · [Password recovery](docs/concepts/recovery.md) · [Login request limits](docs/concepts/request-limits.md) · [Sign-in form feedback](docs/concepts/form-errors.md) · [Frontend dependencies](docs/concepts/frontend-composition.md) · [Backend dependency direction](docs/concepts/clean-architecture.md) · [Backend dependency injection](docs/concepts/injection.md) · [Recruiting workspace permissions](docs/concepts/workspace.md) |
| Discovery and presentation | [Dashboard access](docs/concepts/route-guards.md) · [Accessible loading states](docs/concepts/loading.md) · [Language and dates](docs/concepts/localization.md) · [Theme persistence](docs/concepts/appearance.md) · [Company profiles](docs/concepts/company-profiles.md) · [Reusable listing templates](docs/concepts/listing-templates.md) · [Listing visibility](docs/concepts/publication.md) · [Application deadline days](docs/concepts/deadlines.md) · [New recruiting rounds](docs/concepts/recruiting-rounds.md) · [Filtered search and pages](docs/concepts/search.md) · [Search timing and stale responses](docs/concepts/search-timing.md) · [Server-rendered job pages](docs/concepts/public-rendering.md) · [Public job links](docs/concepts/sitemap.md) · [Personalized suggestions](docs/concepts/recommendations.md) · [Saved jobs](docs/concepts/bookmarks.md) · [Saved search digests](docs/concepts/digests.md) · [Weekly goals](docs/concepts/weekly-goals.md) |
| Applications and private data | [Career profile snapshots](docs/concepts/career-profile.md) · [Draft autosave](docs/concepts/drafts.md) · [Review and screening questions](docs/concepts/screening.md) · [Submitting once](docs/concepts/submission.md) · [Resume ownership and cleanup](docs/concepts/resume-storage.md) · [PDF quarantine](docs/concepts/file-scanning.md) · [Application timeline](docs/concepts/timeline.md) · [Personal data export](docs/concepts/data-export.md) · [Candidate account closure](docs/concepts/closure.md) · [Future recruiting consent](docs/concepts/talent-consent.md) |
| Recruiting decisions | [Application stages](docs/concepts/stages.md) · [Withdrawing an application](docs/concepts/withdrawal.md) · [Duplicate recruiter notes](docs/concepts/notes.md) · [Conversation read position](docs/concepts/messages.md) · [Recruiter filter presets](docs/concepts/filter-presets.md) · [Private recruiter tasks](docs/concepts/follow-ups.md) · [Workload redistribution](docs/concepts/workload.md) · [Scheduled reassignment](docs/concepts/scheduled-plans.md) · [Recruiting deadlines](docs/concepts/stage-reminders.md) · [Interview scheduling](docs/concepts/interviews.md) · [Interview reservations](docs/concepts/slot-booking.md) · [Reschedule proposals](docs/concepts/rescheduling.md) · [Calendar invitations](docs/concepts/calendar.md) · [Interview scorecards](docs/concepts/scorecards.md) · [Internal offer approval](docs/concepts/offer-review.md) · [Offer deadlines](docs/concepts/offer-expiry.md) · [Offer extensions](docs/concepts/extensions.md) · [Offer acceptance and capacity](docs/concepts/hiring.md) · [Onboarding checklists](docs/concepts/onboarding.md) · [Hiring conversion cohorts](docs/concepts/hiring-funnel.md) · [Hiring time reports](docs/concepts/stage-reports.md) |
| Administration and data | [Account changes and audit history](docs/concepts/audit.md) · [Moderation appeals](docs/concepts/appeals.md) · [Bounded list queries](docs/concepts/eager-loading.md) · [Invitation pagination](docs/concepts/invitation-cursors.md) · [Invitation totals in Redis](docs/concepts/invitation-cache.md) · [Concurrent cache misses](docs/concepts/cache-rebuild.md) · [Evolving offer storage](docs/concepts/schema-history.md) |
| Delivery and operations | [Queued notifications](docs/concepts/queue.md) · [Mail delivery receipts](docs/concepts/mail-receipts.md) · [Quiet hours](docs/concepts/quiet-hours.md) · [Notification history](docs/concepts/notification-history.md) · [Scheduled work and retention](docs/concepts/scheduler.md) · [Server and database diagnostics](docs/concepts/monitoring.md) · [Optional Slack alerts](docs/concepts/alerts.md) · [HTTP routing and Docker DNS](docs/concepts/networking.md) · [Nginx and PHP](docs/concepts/web-entry.md) |
| Verification and releases | [OpenAPI compatibility](docs/concepts/contracts.md) · [Database test isolation](docs/concepts/isolated-tests.md) · [Testing simultaneous acceptances](docs/concepts/concurrent-hiring.md) · [Browser test boundaries](docs/concepts/browser-tests.md) · [Automated accessibility checks](docs/concepts/accessibility.md) · [Coverage and dependency checks](docs/concepts/quality-gates.md) · [CI and staging gates](docs/concepts/pipeline.md) · [Staging rollback](docs/concepts/rollback.md) · [Restoring private documents](docs/concepts/restore.md) |

## Configuration and support

Use Docker Compose v2 with profile support and a running Docker engine. For host development use Composer with PHP 8.4 and Node 24 with npm. See [local setup](#local-docker-setup) before starting services. The [isolated demo](backend/README.md#bilingual-local-demo) uses a separate SQLite volume.

| Setting | Local behavior and overrides |
| --- | --- |
| `NEXT_INTERNAL_API_URL`, `NEXT_PUBLIC_API_URL` | Next checks them in that order, then falls back to `http://localhost:8000`. Compose supplies the internal Laravel address. |
| `APP_KEY`, `DB_USERNAME`, `DB_PASSWORD` | Keep values private. The API, scheduler and worker need consistent settings. Preserve the existing key when restoring encrypted data. |
| `DB_CONNECTION`, `SESSION_DRIVER` | [Backend example](backend/.env.example) selects MySQL and database sessions. The test suite forces SQLite in memory. |
| `SESSION_LIFETIME`, `SESSION_SAME_SITE`, `SESSION_SECURE_COOKIE` | Local example uses 120 minutes, lax and HTTP development cookies. Review HTTPS settings separately for staging. |
| `CACHE_STORE`, `QUEUE_CONNECTION` | Local example uses Redis for both. Browser tests use array cache and synchronous queues. `INVITATION_STATISTICS` is opt-in. |
| `PRIVATE_FILE_SCAN_RESUMES` | Enabled by default outside testing. [Scanner configuration](backend/config/private-files.php) targets ClamAV on port 3310. |
| `MONITORING_STACK` | Optional channel override. See [monitoring](backend/README.md#production-monitoring) for alert delivery and log sensitivity. |

When a login loops, check the [cookie route](docs/concepts/session.md) and origin first. For late mail or scans use `docker compose ps` and the [symptom table](docs/concepts.md#6-an-administrator-investigates). For recovery, pair the [database and private files](backend/README.md#back-up-and-restore-applications-and-resumes). The drill checks a sample download and access control. It establishes no production recovery-time guarantee.

## Current capabilities

| Role | Workflows |
| --- | --- |
| Visitor | Browse published jobs and company profiles. Sign in or register and return to the selected listing. |
| Jobseeker | Bookmark jobs, save searches, manage resumes, build an online resume and save it as a PDF, choose who can see that profile, review and submit an application, message recruiters, reserve or respond to interviews, and accept or decline offers. |
| Employer and recruiter | Manage listings and recruiting workspaces, review and compare applicants, assign recruiters, schedule interviews and score candidates, approve offers, and track hiring stages. |
| Admin | Review platform analytics and audit history, manage user accounts, monitor background jobs, and handle listing moderation and appeals. |

After offer acceptance, the candidate and employer can track their assigned onboarding tasks from the application detail page. Employers can set the template for future hires in **Recruiting team** and download date-filtered hiring reports for their workspace or a single listing.

In **Account settings**, everyone can see where they are signed in and end those sign-ins, and candidates and employers can close their account. Admins must set up two-factor sign-in. The site can be installed as an app, with notifications on phones and computers.

Public job pages include canonical links and share metadata, and a **Share this job** button. The live `/sitemap.xml` reflects the listings currently accepting applications.

## Verification progress

See the [24 December review](docs/TASK_LOG.md#documentation-review) for current local results and limitations. The [Batch I release report](docs/BATCH_I_RELEASE.md) covers a prior revision.

### Historical baseline · 9 December 2026

Local verification recorded on 9 December 2026 for `d06c62b` on `jobboard/indexed-backlog`.

| Check | Verified result |
| --- | --- |
| Laravel Pest · SQLite | **154 tests passed** with 3,922 assertions. |
| MySQL 8.0 concurrency | **6 tests passed** with 91 assertions. |
| Frontend Vitest · Node.js 20.20.2 | **682 tests passed** across 52 files. Line coverage was **89.88%** (3,260/3,627), and branch coverage was **81.07%** (2,746/3,387) in the scan's coverage run. |
| Playwright · Chromium, Laravel, and SQLite | **44/44 tests passed**, including wrong-role dashboard redirects, a withdrawn offer during confirmation, and the direct-scheduling hiring journey. |
| SonarQube project Quality Gate | **Passed** after importing fresh PHP Clover and frontend LCOV from `d06c62b`. Vitest enforces the frontend line and branch coverage minimums. |
| Local CI checks | Workflow lint, PHP formatting, architecture boundaries, OpenAPI type drift, production dependency audit, ESLint, TypeScript, and the Next.js production build passed. |

### Completed December backlog

1. Employer applicant totals show a loading indicator and placeholders until the first response arrives. Confirmed zero counts display as zero.
2. Saved the working changes on a local branch and verified a clean checkout. CI generates Next.js route types before running TypeScript, and the generated OpenAPI file uses LF line endings.
3. Verified that a candidate responding to a withdrawn offer sees the error and the refreshed offer without reloading.
4. Dashboard content waits for session verification. Role redirects were verified in the browser for all three account types.
5. Verified that rejected applicant stage changes and offer withdrawals restore the controls and preserve the applicant's stage in the table and pipeline.
6. Added Laravel feature coverage for expired interview slots, overlapping employer or candidate schedules, and repeat booking requests.
7. Promoted the direct-scheduling hiring journey into the regular Playwright suite. The same application reaches `Hired` in both dashboards.
8. Docker startup applies pending migrations. Demo seeding is explicit, and a disposable MySQL restart preserved an edited record.
9. Localized application next steps, offer decision dialogs and notices, and timestamps in English and Thai.
10. Added [same-revision SonarQube verification](#reproduce-sonarqube-verification) with a recorded quality gate.

Store local coverage exports, browser traces, and audit snapshots under the ignored `output/` directory. Playwright reference screenshots under `frontend/e2e/__screenshots__/` are test fixtures and belong in version control. GitHub Actions retains browser failure artifacts for seven days.

The December 9 browser report was written to `output/indexed-browser/final/report/index.html`. The revision, coverage reports, and gate result are in `output/sonar/d06c62b65ce1-20261209-030901/` on the verification machine.

## Project Structure

```text
backend/   Laravel API, Sanctum auth, migrations, seeders, tests
frontend/  Next.js app, dashboard pages, auth UI, API client
```

```text
fullstack-jobboard/
├── .github/
│   └── workflows/
│       └── ci.yml
├── backend/
│   ├── app/
│   │   ├── Application/
│   │   │   ├── Admin/
│   │   │   ├── Auth/
│   │   │   ├── Interviews/
│   │   │   ├── JobListings/
│   │   │   └── JobApplications/
│   │   ├── Domain/
│   │   │   ├── Admin/
│   │   │   ├── Auth/
│   │   │   ├── Interviews/
│   │   │   ├── JobListings/
│   │   │   └── JobApplications/
│   │   ├── Http/
│   │   ├── Infrastructure/
│   │   ├── Models/
│   │   ├── Notifications/
│   │   ├── Providers/
│   │   └── Support/
│   ├── bootstrap/
│   ├── config/
│   ├── database/
│   │   ├── factories/
│   │   ├── migrations/
│   │   └── seeders/
│   ├── docs/
│   │   └── ARCHITECTURE.md
│   ├── resources/
│   │   └── openapi.json
│   ├── routes/
│   ├── tests/
│   ├── composer.json
│   └── README.md
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   └── (dashboard)/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── jobs/
│   │   │   ├── employer/
│   │   │   ├── applications/
│   │   │   ├── interviews/
│   │   │   ├── admin/
│   │   │   └── notifications/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── infrastructure/
│   │   │   └── http/
│   │   │       └── generated/
│   │   ├── lib/
│   │   ├── store/
│   │   ├── types/
│   │   └── proxy.ts
│   ├── e2e/
│   ├── next.config.ts
│   ├── package.json
│   └── README.md
├── docs/
│   ├── concepts.md
│   ├── concepts/
│   └── architecture/
├── scripts/
│   └── test-e2e.sh
├── docker-compose.yml
├── AGENTS.md
├── CLAUDE.md
└── README.md
```

The application form crosses both stacks. The arrows show the runtime calls for a submission. The backend service provider supplies the repository implementation.

```mermaid
flowchart TD
    subgraph Frontend["Next.js · application feature"]
        Form["JobApplicationForm"] --> Submit["SubmitJobApplication · TypeScript"]
        Submit --> Adapter["LaravelJobApplicationRepository"]
        Adapter --> Client["Axios and Next.js rewrite"]
    end
    Client -->|"POST with session and CSRF"| Route
    subgraph Backend["Laravel · JobApplications"]
        Route["Sanctum and email verification"] --> Controller["JobApplicationController"]
        Controller --> Action["SubmitJobApplication · PHP"]
        Action --> Repo["JobApplicationRepository"]
        Repo --> Storage["EloquentJobApplicationRepository"]
    end
    Storage --> DB[("MySQL")]
    Action -->|"After the write"| Notice["Employer notification"]
```

## Local Docker Setup

From the project root, copy `backend/.env.example` to `backend/.env.docker` if you are setting up a new workspace. Keep the existing file and application key when reusing a database.

```bash
docker compose up -d
```

The API runs pending migrations on startup. For a new workspace with an empty `APP_KEY`, generate it once and recreate the services that read that environment file.

```bash
docker compose exec laravel-api php artisan key:generate --env=docker --no-interaction
docker compose up -d --force-recreate laravel-api queue-worker scheduler
```

To add demo accounts and listings, run `docker compose exec laravel-api php artisan db:seed --no-interaction`. The [backend setup guide](backend/README.md#reset-a-disposable-demo-database) documents the separate database reset.

Services:

| Service | URL / Port |
| --- | --- |
| Frontend | `http://localhost:3000` |
| Laravel API | `http://localhost:8000` |
| Queue worker | Background process; no host port |
| Scheduler | Runs digests, reminders, scans, reassignment and maintenance |
| MySQL | `localhost:3306` |
| Redis | `localhost:6379` |
| Mailpit UI | `http://localhost:8025` |

### Container users

The backend image runs as `www-data` (user ID 33) and the frontend image as `node` (user ID 1000). Neither runs as root.

- **Windows and macOS:** Docker Desktop makes the mounted source folders writable, so there is no user ID to set.
- **Linux:** containers need the user ID that owns the checkout. Set it once in a `.env` file at the project root:

  ```bash
  echo "APP_UID=$(id -u)" >> .env
  ```

If you used this project before the switch, files created by the older root containers can still belong to root. The API then stops at startup and names the file. Fix the ownership once. File contents do not change.

On Windows and macOS:

```bash
docker compose build laravel-api
docker compose run --rm --no-deps --user root laravel-api chown -R www-data:www-data storage bootstrap/cache
```

On Linux:

```bash
sudo chown -R "$(id -u):$(id -g)" backend frontend
```

If the frontend reports `EACCES` for `node_modules` or `.next`, recreate its two disposable volumes. Database volumes are not affected.

```bash
docker compose up -d --build --renew-anon-volumes nextjs-app
```

A staging server that already ran a root image needs one ownership fix before its next release. Run it with the same settings as the deployment:

```bash
docker compose -f docker-compose.staging-release.yml -p jobboard-staging run --rm --no-deps --user root laravel-api chown -R www-data:www-data storage
```

Laravel still listens on port 80 inside its container. Docker 20.10 and later allow that without root.

Run backend tests without exposing the development MySQL database to `RefreshDatabase`:

```bash
docker compose --profile test run --rm backend-test
```

The frontend container talks to the backend through Docker as `http://laravel-api:80`. Browser calls use relative paths on the Next.js origin. Direct API clients can use `http://localhost:8000`.

Run the Playwright suite against the isolated E2E stack:

```bash
bash scripts/test-e2e.sh
```

The E2E profile uses dedicated Laravel, Next.js, SQLite-volume, and Playwright services. It seeds an ended confirmed interview through `BrowserTestSeeder` to verify no-show from both roles and the unchanged application stage. It also covers browsing published jobs, applying, scheduling interviews, handling job offers, and account and admin flows.

The default run includes hiring, candidate workflow, weekly goal and consent checks on Firefox and WebKit alongside Chromium. To run the full functional suite on each engine with fresh fixtures, use `FULL_BROWSER_SUITE=1 bash scripts/test-e2e.sh`. Visual baselines are Chromium-specific. The staging sign-in test requires a separately configured staging environment.

See [Batch F release verification](docs/TASK_LOG.md#batch-f-release-verification) for the local benchmark, test results and open release risks.

### Local staging rehearsal

`docker-compose.staging-rehearsal.yml` runs the Next.js production build, Laravel, MySQL, Redis, a queue worker, and a scheduler on an isolated Compose network. The frontend and API bind to loopback on ports 3101 and 8101. Set `REHEARSAL_APP_KEY` to a dedicated Laravel key and use a fresh Compose project name. Seed only synthetic records with `php artisan db:seed --class=BrowserTestSeeder` inside `laravel-api`, then run the `continuous-hire.spec.ts` browser journey against port 3101 using `PLAYWRIGHT_BASE_URL`.

The CI staging gate runs the hiring journey and a scanned PDF attachment exchange on Chromium, Firefox, and WebKit. Each browser gets a fresh MySQL database and its own artifact. The gate also checks the migration status, public API response, scheduled commands, and offer notification processing on the Redis worker. Set `PLAYWRIGHT_PRIVATE_FILE_SCAN=1` to include the attachment exchange during a local rehearsal.

### Practise a release

One command practises a whole release on your computer. It needs Docker, Node, OpenSSL and the frontend packages with Playwright's Chromium.

```bash
bash scripts/practise-release.sh
```

It builds the real release images, stores them in a small image store on your computer and runs the real deployment script four times: a first release on an empty server, an update, a deliberately broken update that must roll back by itself, and a manual rollback. Between the first two it deletes all accounts and all backups on the server, and brings both back from an encrypted copy at another place. Everything is removed afterwards. Add `--keep` to leave the application running at `http://localhost:3101`, and `--remove` to delete it later. CI runs the same command on every push, and a real release waits for it.

For a real server, follow [the server checklist](docs/SERVER_CHECKLIST.md).

### Staging release

Configure a GitHub Environment named `staging` and a dedicated Linux runner with the `jobboard-staging` label, Docker access, and Chromium system dependencies. Set repository variable `JOBBOARD_STAGING_ENABLED` to `true`. In the Environment, set `STAGING_URL`, `STAGING_SETTINGS_FILE`, and `STAGING_STATE_DIR`. The settings file and release state directory live on that runner. Protect the settings file and keep its contents outside Git.

Create the settings file with `bash scripts/create-staging-settings.sh <file> <https URL>`, which generates its secrets. The settings file supplies `APP_KEY`, `APP_URL`, `FRONTEND_URL`, MySQL and Laravel database credentials, `SANCTUM_STATEFUL_DOMAINS`, `CORS_ALLOWED_ORIGINS`, and the secure session cookie setting. Route HTTPS traffic to the loopback Next.js port in [the release Compose file](docker-compose.staging-release.yml). Laravel, MySQL, Redis, ClamAV, and Mailpit use the internal network. Set the Environment secrets `STAGING_CANDIDATE_EMAIL` and `STAGING_CANDIDATE_PASSWORD` for a dedicated synthetic candidate. The first release creates that account; the password needs at least 12 characters.

Dispatch CI from the default branch with `release_staging` enabled. The workflow waits for the browser rehearsal, the recovery drill and the release practice before publishing images to GHCR. The runner deploys the images by digest, then checks the public API, live Redis worker, scheduler, and candidate sign-in and application history. If a check fails, it restores the last successful image pair and verifies it again. For a manual reversal, run `bash scripts/deploy-jobboard-staging.sh --rollback` on the staging runner with the same settings. Keep migrations compatible with the previous release so an image rollback can reuse the database.

To rehearse switching releases, stop the frontend, API, worker, and scheduler, point `REHEARSAL_SOURCE_ROOT` at an extracted release checkout with its backend dependencies installed, and rebuild and start those services under the same Compose project. This preserves the rehearsal database and private file volume. Verify the public catalog and hiring workflow after switching, and switch back before applying migrations from the newer checkout. [Database and private file recovery](backend/README.md#back-up-and-restore-applications-and-resumes) uses a separate destination project.

### MySQL concurrency checks

Run the MySQL 8.4 suite with the same Compose configuration as CI. Use a fresh project name throughout if the example name already exists. The final command deletes that project’s volumes. See [the last opening test](docs/concepts/concurrent-hiring.md).

```bash
docker compose -p jobboard-mysql-concurrency -f docker-compose.yml -f docker-compose.mysql-test.yml --profile test run --rm --build --no-deps backend-test composer install --no-interaction --prefer-dist --no-progress
docker compose -p jobboard-mysql-concurrency -f docker-compose.yml -f docker-compose.mysql-test.yml --profile test run --rm backend-test
docker compose -p jobboard-mysql-concurrency -f docker-compose.yml -f docker-compose.mysql-test.yml --profile test down --volumes
```

Two PHP processes use the Laravel API routes simultaneously. MySQL confirms both sessions are blocked by the test's row lock, directly or through another waiting transaction. The test then releases the lock and checks the responses and committed data. The suite covers competing reservations for the last published interview slot, simultaneous offer approvals, offer acceptance versus application withdrawal, overlapping interviews, and competing acceptances for the final opening.

## Continuous Integration

The [CI workflow](.github/workflows/ci.yml) defines 12 jobs, including conditional coverage and staging jobs. The main checks include

- workflow validation with actionlint;
- Laravel formatting, clean-architecture boundaries, and the complete Pest suite;
- generated OpenAPI type drift, frontend dependency audit, lint, typecheck, Vitest with minimums of 90% line and 85% branch coverage, and production build;
- a separate MySQL 8.4 job for concurrent writes in the hiring flow.
- a PostgreSQL job that rolls every migration back and forward, then runs the backend suite.
- the isolated Docker/Playwright suite after its prerequisite jobs pass.

Staging rehearsal, recovery and release practice gate the [manual staging path](docs/concepts/pipeline.md). [Dependabot](.github/dependabot.yml) schedules dependency updates separately.

Failed browser runs retain their Playwright report, trace, screenshot, and video artifacts for seven days. The same commands can be exercised locally with the backend test profile, the frontend npm scripts, and `bash scripts/test-e2e.sh`.

### Verify a complete batch

Run from a clean checkout in PowerShell 7.2 or later with Docker, Git, backend Composer dependencies and frontend npm dependencies installed. Use a dedicated SonarQube project with the previous-version period and the environment variables below. Analyze the pre-batch commit with `scripts/sonar-quality.ps1` first. For Batch I the baseline is `022c2ff`.

```powershell
./scripts/verify-release.ps1 -Baseline 022c2ff
```

The command tests SQLite migration, rollback and reapplication, checks OpenAPI drift, lint, types and the production build, and gives each browser a fresh Compose project. It runs Pest and Vitest coverage and checks SonarQube. Repeat scans for the same baseline share a project version so fixes remain part of the full batch comparison. Reserve the project for this run. Each run records logs, step results and a readiness report under `output/release/`. The verifier exits with a failure if evidence is missing or a check fails. It does not deploy. Hosted CI and the staging journey still require their own results.

Batch I requires at least 96.5% PHP statement coverage, 94% frontend line coverage, 90% frontend branch coverage and 94% overall SonarQube coverage. Duplication must stay at or below 1.3%. The report also requires a passing gate, three A ratings and zero bugs, vulnerabilities and new violations. Run `./scripts/test-release-report.ps1` to exercise the thresholds locally.

For local reruns, `-VendorArchive <path>` accepts a trusted tar containing the matching backend `vendor/` directory. This mode uses the existing `jobboard-php-coverage` PCOV image and installed frontend dependencies. Omit it for clean installs. For an isolated local scanner, set `SONAR_DOCKER_NETWORK` and `SONAR_DOCKER_HOST_URL` to the private Docker network and its internal URL for the same SonarQube instance. The host URL must still work from PowerShell. Run with `-Concurrency 3` only with a `-BrowserOverride` Compose file that removes fixed host ports and separates engine outputs.

### Reproduce SonarQube verification

From a clean checkout, set `SONAR_HOST_URL` to a SonarQube URL reachable from Docker and set `SONAR_TOKEN` to a token with permission to analyze the project. Run `pwsh -File scripts/sonar-quality.ps1`. Pass `-ProjectKey` for a project other than `dashboard-api`.

The command generates fresh PHP Clover and frontend LCOV reports for the same Git revision, imports them, and waits for the configured quality gate. It records the revision, coverage reports, and scan log under `output/sonar/`. The database used for PHP coverage is isolated in memory.

When enabled, the PR can also receive a SonarQube Cloud check. Check its results on the PR, since it compares the PR with its target branch. The cloud scan excludes the generated OpenAPI TypeScript file. The frontend CI job still regenerates the file and checks it for drift.

### Test coverage in SonarCloud

The repository supplies coverage through an optional CI job. It stays off until the repository owner does these steps:

1. In SonarCloud, open **My Account → Security** and create a token.
2. In GitHub, open **Settings → Secrets and variables → Actions** and save the token as the secret `SONAR_TOKEN`.
3. In the SonarCloud project, open **Administration → Analysis Method** and turn off **Automatic Analysis**. The two methods cannot run together.
4. In GitHub, add the repository variable `SONAR_CI_ENABLED` with the value `true`.

## Backend

The Laravel app lives in `backend/`.

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --no-interaction
```

API routes are prefixed with:

```text
/api/v1
```

See the [backend API guide](backend/README.md). Run tests from the repository root with `docker compose --profile test run --rm backend-test`.

The backend uses strict inward dependencies for authentication, job listings, applications, interviews, admin analytics, and immutable admin audit history: HTTP controllers call application use cases, use cases depend on contracts and domain entities, and Laravel/Eloquent, transaction, private-file, and queued-notification implementations are injected by the service container.

## Frontend

The Next.js app lives in `frontend/`.

```bash
cd frontend
npm install
npm run dev
```

See the [frontend guide](frontend/README.md).

The frontend mirrors that structure per feature with `domain`, `application`, `infrastructure`, `composition`, and `presentation` layers. Authentication, public job browsing, employer job management, candidate application history/withdrawal, applicant review, interview scheduling, admin analytics/user management/audit history, and in-app notifications all use generated-contract-aware Laravel adapters.
