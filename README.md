# JobBoard Full Stack

Full-stack job board project with a Laravel API backend and a Next.js frontend in one repository.

## Current capabilities

| Role | Workflows |
| --- | --- |
| Visitor | Browse published jobs and company profiles. Sign in or register and return to the selected listing. |
| Jobseeker | Bookmark jobs, save searches, manage resumes and a career profile, review and submit an application, message recruiters, reserve or respond to interviews, and accept or decline offers. |
| Employer and recruiter | Manage listings and recruiting workspaces, review and compare applicants, assign recruiters, schedule interviews and score candidates, approve offers, and track hiring stages. |
| Admin | Review platform analytics and audit history, manage user accounts, monitor background jobs, and handle listing moderation and appeals. |

After offer acceptance, the candidate and employer can track their assigned onboarding tasks from the application detail page.

## Verification progress

Local verification recorded on 7 December 2026.

| Check | Verified result |
| --- | --- |
| Frontend Vitest · Node.js 20.20.2 | 679 tests passed across 52 files. Line coverage **89.51%** (3,236/3,615), branch coverage **80.85%** (2,729/3,375). |
| SonarQube frontend | **91.1%** line coverage and **80.9%** branch coverage. SonarQube and Vitest counted the same 3,375 branches and used different executable-line totals. |
| SonarQube project Quality Gate | Passed with zero new violations. The project scan imported the frontend LCOV and reused the PHP Clover report from the earlier audit. The frontend coverage minimums are enforced in Vitest. |
| Playwright · Laravel and SQLite | **39/39** repository tests passed. A separate audit case verified one application through submission, interview confirmation, offer acceptance, and `Hired` in both dashboards. |

Priority gaps from the December branch review included employer applicant management, wrong-role dashboard redirects, and refreshing application details when an offer changes before the candidate responds.

Store local coverage exports, browser traces, and audit snapshots under the ignored `output/` directory. Playwright reference screenshots under `frontend/e2e/__screenshots__/` are test fixtures and belong in version control. GitHub Actions retains browser failure artifacts for seven days.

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
│   │   └── UI/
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
├── scripts/
│   └── test-e2e.sh
├── docker-compose.yml
├── AGENTS.md
├── CLAUDE.md
└── README.md
```

```mermaid
flowchart LR
    subgraph Repo["JobBoard Full Stack Repository"]
        subgraph Frontend["frontend/ - Next.js"]
            Pages["App Router Pages"]
            AuthUi["Login and Register UI"]
            ApiClient["Axios API Client"]
        end

        subgraph Backend["backend/ - Laravel API"]
            Routes["API Routes /api/v1"]
            Sanctum["Sanctum Session Auth"]
            Controllers["API Controllers"]
            UseCases["Application Use Cases"]
            Database["Eloquent Repositories, Migrations, Models"]
        end

        Compose["docker-compose.yml"]
    end

    Browser["Browser http://localhost:3000"] --> Pages
    Pages --> ApiClient
    ApiClient -->|"credentials + CSRF"| Routes
    Routes --> Sanctum
    Routes --> Controllers
    Controllers --> UseCases
    UseCases --> Database
    Compose --> Frontend
    Compose --> Backend
    Compose --> Services["MySQL, Redis, Mailpit, Queue worker, Scheduler"]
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
| Scheduler | Background process for daily saved-search digests |
| MySQL | `localhost:3306` |
| Redis | `localhost:6379` |
| Mailpit UI | `http://localhost:8025` |

Run backend tests without exposing the development MySQL database to `RefreshDatabase`:

```bash
docker compose --profile test run --rm backend-test
```

The frontend container talks to the backend through Docker as `http://laravel-api:80`. Browser requests use the public API at `http://localhost:8000`.

Run the Playwright suite against the isolated E2E stack:

```bash
bash scripts/test-e2e.sh
```

The E2E profile uses dedicated Laravel, Next.js, SQLite-volume, and Playwright services. It seeds an ended confirmed interview through `BrowserTestSeeder` to verify no-show from both roles and the unchanged application stage. It also covers browsing published jobs, applying, scheduling interviews, handling job offers, and account and admin flows.

Run the MySQL 8.0 concurrency suite with the same Compose configuration as CI. It uses a dedicated project and volume.

```bash
docker compose -p jobboard-mysql-concurrency -f docker-compose.yml -f docker-compose.mysql-test.yml --profile test run --rm --build --no-deps backend-test composer install --no-interaction --prefer-dist --no-progress
docker compose -p jobboard-mysql-concurrency -f docker-compose.yml -f docker-compose.mysql-test.yml --profile test run --rm backend-test
docker compose -p jobboard-mysql-concurrency -f docker-compose.yml -f docker-compose.mysql-test.yml --profile test down --volumes
```

Two PHP processes use the Laravel API routes simultaneously. MySQL confirms both sessions are blocked by the test's row lock, directly or through another waiting transaction. The test then releases the lock and checks the responses and committed data. The suite covers accepting an offer versus withdrawing the application, overlapping interviews for a shared employer or candidate, and two candidates accepting the final opening.

## Continuous Integration

`.github/workflows/ci.yml` defines five jobs:

- workflow validation with actionlint;
- Laravel formatting, clean-architecture boundaries, and the complete Pest suite;
- generated OpenAPI type drift, frontend dependency audit, lint, typecheck, Vitest with 80% minimums for both line and branch coverage, and production build;
- a separate MySQL 8.0 job for concurrent writes in the hiring flow.
- the isolated Docker/Playwright suite after its prerequisite jobs pass.

Failed browser runs retain their Playwright report, trace, screenshot, and video artifacts for seven days. The same commands can be exercised locally with the backend test profile, the frontend npm scripts, and `bash scripts/test-e2e.sh`.

### Reproduce SonarQube verification

From a clean checkout, set `SONAR_HOST_URL` to a SonarQube URL reachable from Docker and set `SONAR_TOKEN` to a token with permission to analyze the project. Run `pwsh -File scripts/sonar-quality.ps1`. Pass `-ProjectKey` for a project other than `dashboard-api`.

The command generates fresh PHP Clover and frontend LCOV reports for the same Git revision, imports them, and waits for the configured quality gate. It records the revision, coverage reports, and scan log under `output/sonar/`. The database used for PHP coverage is isolated in memory.

## Backend

The Laravel app lives in `backend/`.

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --no-interaction
php artisan test --compact
```

API routes are prefixed with:

```text
/api/v1
```

See `backend/README.md` for the backend API details.

The backend uses strict inward dependencies for authentication, job listings, applications, interviews, admin analytics, and immutable admin audit history: HTTP controllers call application use cases, use cases depend on contracts and domain entities, and Laravel/Eloquent, transaction, private-file, and queued-notification implementations are injected by the service container.

## Frontend

The Next.js app lives in `frontend/`.

```bash
cd frontend
npm install
npm run dev
```

See `frontend/README.md` for frontend-specific notes.

The frontend mirrors that structure per feature with `domain`, `application`, `infrastructure`, `composition`, and `presentation` layers. Authentication, public job browsing, employer job management, candidate application history/withdrawal, applicant review, interview scheduling, admin analytics/user management/audit history, and in-app notifications all use generated-contract-aware Laravel adapters.
