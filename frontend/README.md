# Job Board Frontend

Next.js frontend for a Job Board application backed by a Laravel 13 REST API. The app uses Laravel Sanctum SPA authentication with cookie-based sessions, not JWT tokens.

[Hiring walkthrough](../docs/concepts.md) · [Frontend dependencies](../docs/concepts/frontend-composition.md) · [Session guards](../docs/concepts/route-guards.md) · [Browser tests](../docs/concepts/browser-tests.md)

## Language and appearance

The EN or TH button shows the active language. Press it to switch between English and Thai. Signed-in users keep their language preference across sessions. The adjacent monitor, sun or moon opens the theme selector. System follows the device setting. The browser stores the selection for one year in the `board-theme` cookie.

On small screens, scroll the workspace tabs horizontally. The current tab scrolls into view. Search results show the matching count above the list, with job tools below it. Job descriptions, names and other user-entered content keep their original wording.

See [Batch L](../docs/BATCH_L_UI.md) for the browser checks and rollout limits.

## Tech Stack

- Next.js App Router with TypeScript
- React 19
- Tailwind CSS
- Axios behind repository implementations
- Zustand for auth state
- React Hook Form and Zod for forms
- Vitest and React Testing Library for unit and component tests
- Recharts for dashboard visualizations
- Docker Compose for local full-stack development

This repository uses Next.js 16.5.3. Protected dashboard routes check the session cookie in `src/proxy.ts` and apply role-based navigation in the dashboard layout.

## Backend

The frontend expects the Laravel API project at:

```text
..\backend
```

Default host API URL:

```text
http://localhost:8000
```

Browser requests are sent through Next.js rewrites, so frontend code calls relative URLs such as `/api/v1/auth/login` and `/sanctum/csrf-cookie`. In Docker, Next.js proxies those requests to `http://laravel-api:80`. On the host, [URL resolution](src/infrastructure/http/laravelApiUrl.ts) uses `NEXT_INTERNAL_API_URL`, then `NEXT_PUBLIC_API_URL`, then `http://localhost:8000`.

Required Laravel endpoints:

- `GET /sanctum/csrf-cookie`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `PATCH /api/v1/auth/profile`
- `GET /api/v1/job-listings`
- `GET /api/v1/job-listings/{id}`
- `GET /api/v1/jobseeker/saved-jobs`
- `POST /api/v1/jobseeker/saved-jobs/{jobListing}`
- `DELETE /api/v1/jobseeker/saved-jobs/{jobListing}`
- `GET /api/v1/employer/job-listings`
- `GET /api/v1/employer/job-listings/{id}`
- `POST /api/v1/employer/job-listings`
- `PUT /api/v1/employer/job-listings/{id}`
- `POST /api/v1/employer/job-listings/{id}/publish`
- `POST /api/v1/employer/job-listings/{id}/close`
- `POST /api/v1/job-listings/{id}/applications`
- `GET /api/v1/jobseeker/applications`
- `GET /api/v1/job-applications/{id}`
- `PATCH /api/v1/jobseeker/applications/{id}/withdraw`
- `PATCH /api/v1/jobseeker/applications/{id}/offers/{offer}`
- `GET /api/v1/job-applications/{id}/offers`
- `GET /api/v1/employer/job-listings/{id}/applications`
- `PATCH /api/v1/employer/applications/{id}/status`
- `POST /api/v1/employer/applications/{id}/offers`
- `PATCH /api/v1/employer/applications/{id}/offers/{offer}/revoke`
- `GET /api/v1/job-applications/{id}/resume`
- `POST /api/v1/employer/applications/{id}/interviews`
- `GET /api/v1/employer/interviews`
- `PATCH /api/v1/employer/interviews/{id}/reschedule`
- `PATCH /api/v1/employer/interviews/{id}/cancel`
- `PATCH /api/v1/employer/interviews/{id}/complete`
- `PATCH /api/v1/employer/interviews/{id}/no-show`
- `GET /api/v1/jobseeker/interviews`
- `PATCH /api/v1/jobseeker/interviews/{id}/confirm`
- `PATCH /api/v1/jobseeker/interviews/{id}/decline`
- `POST /api/v1/jobseeker/interviews/{id}/reschedule-requests`
- `PATCH /api/v1/employer/interviews/{id}/reschedule-requests/{requestId}`
- `GET /api/v1/admin/dashboard`
- `GET /api/v1/admin/audit-entries`
- `GET /api/v1/admin/users`
- `PATCH /api/v1/admin/users/{id}`
- `GET /api/v1/notifications`
- `PATCH /api/v1/notifications/{id}/read`
- `POST /api/v1/notifications/read-all`

## Auth Flow

Login follows the Sanctum SPA sequence:

1. `GET /sanctum/csrf-cookie`
2. `POST /api/v1/auth/login`
3. Map the returned transport DTO to the `User` domain entity
4. Save the authenticated user in the presentation store
5. Redirect users by role:
   - `admin` -> `/admin/dashboard`
   - `employer` -> `/employer/jobs`
   - `jobseeker` -> `/jobseeker/browse`

On a browser reload, the `GetCurrentUser` use case calls `GET /api/v1/auth/me` to restore the session-backed user.

Protected routes are guarded in `src/proxy.ts` by checking for the Laravel session cookie, `job_board_session`. Unauthenticated requests to `/admin/*`, `/dashboard/*`, `/employer/*`, or `/jobseeker/*` are redirected to `/login?next=...`.

The dashboard role guard waits for the session lookup before rendering page content. It redirects signed-in users to their own workspace when they open a route for another role, and offers a retry if the session check is temporarily unavailable.

Next.js rewrites are configured in `next.config.ts`:

- `/api/:path*` -> `${NEXT_INTERNAL_API_URL || NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/:path*`
- `/sanctum/:path*` -> `${NEXT_INTERNAL_API_URL || NEXT_PUBLIC_API_URL || "http://localhost:8000"}/sanctum/:path*`

Axios is configured in `src/infrastructure/http/apiClient.ts` with:

- `baseURL: "/"`
- `withCredentials: true`
- `withXSRFToken: true`
- `X-Requested-With: XMLHttpRequest`

Laravel-specific payload mapping and error conversion live in `features/auth/infrastructure/http/LaravelAuthRepository.ts`.

## Generated API Types

The Laravel OpenAPI document at `../backend/resources/openapi.json` generates the transport declarations in `src/infrastructure/http/generated/openapi.ts`:

```bash
npm run generate:api-types
```

The generated file is committed but must not be edited manually. Laravel HTTP repositories consume its request, query, response, and error types, then map transport DTOs into feature-owned domain entities. Domain and application layers do not import generated or Axios types.

CI regenerates the file and fails when it differs from the committed output, preventing backend contract changes from leaving stale frontend types.

## Environment

Create a local env file from the example:

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Current example values:

```env
NEXT_PUBLIC_API_URL=
NEXT_INTERNAL_API_URL=
NEXT_TELEMETRY_DISABLED=1
```

For Docker, `.env.docker` is already included:

```env
NEXT_PUBLIC_API_URL=
NEXT_INTERNAL_API_URL=http://laravel-api:80
NEXT_TELEMETRY_DISABLED=1
WATCHPACK_POLLING=true
CHOKIDAR_USEPOLLING=true
```

`NEXT_PUBLIC_API_URL` is intentionally blank in local env files because Axios uses same-origin relative URLs through Next rewrites. `NEXT_INTERNAL_API_URL` is used by Docker to reach Laravel through the Compose network; if both values are empty, rewrites target `http://localhost:8000`.

Set `JOB_BOARD_SITE_URL` to the public frontend origin when deploying. The default is `http://localhost:3000`. Public job pages use this origin for canonical and share URLs. `/sitemap.xml` lists job search and up to 49,998 current public listings. It reads the live public catalog, so closed, unpublished, and past-deadline jobs are excluded.

## Local Development

Install dependencies:

```powershell
npm install
```

Run the frontend:

```powershell
npm run dev
```

Open:

```text
http://localhost:3000
```

The root route redirects to `/jobs`, where visitors can search and share open roles without an account.

## Current Pages

- In **Notifications**, choose delivery channels per type and a time zone for interview reminders. Jobseekers can download their profile and submitted application history as JSON from **Account settings**.
- From an employer listing preview, save a named template. Load it in **Create a job listing**, edit the fields, and save the draft. The old application deadline is cleared.
- Add `?campaign=university-fair` to a public job URL such as `/jobs/42`. Applications submitted through that link are counted under that campaign in the workspace and listing hiring reports and CSV downloads.
- **Manage job listing templates** supports preview, rename, and delete. A closed or expired listing preview offers a new recruiting round with its own draft, deadline, and applicant list.
- **Recruiting team** links to the **Recruiter workday** and includes activity filters for type and date. Recruiters can save text from the applicant message composer as a reusable template. Shortlisted candidates can review and send proposed availability from their interview options.
- Campaign reports count a listing view and an application-form visit once per tab, job, and campaign. Submissions count saved applications. Visits and submissions are attributed to the report period by their own event or submission dates.

- `/forgot-password`, `/reset-password`, and `/verify-email`: account recovery and email verification. After confirming in the email tab, use **Check status** on the dashboard to resume the current task.
- `/jobs`: public catalog with URL-based keyword, location, employment type, category, salary ceiling, sorting, and pagination.
- `/jobs/[id]`: shareable public listing detail. The apply flow returns jobseekers to the selected vacancy after sign-in or registration.
- Both job pages list similar open jobs. A company page has **Follow this company**, and **Saved searches** lists the followed companies.
- `/jobs/salaries`: typical salaries by category, and by location for one category.
- When a keyword finds nothing and another spelling does, the results say which spelling was used.
- `/login`: Sanctum login form with role-aware post-login redirect.
- `/register`: validated employer/jobseeker registration using the clean auth flow.
- `/jobseeker/browse`: live Laravel-backed job browsing with [debounced keyword search](../docs/concepts/search-timing.md), filters, sorting, server-backed `Saved only` toggle (`savedOnly=true`), loading/error/empty states, bookmarks, and pagination.
- **Save this search** from public Jobs or candidate Browse keeps the filters under a name. The candidate's **Saved searches** page reopens those filters, removes searches, and turns each daily in-app digest on or off.
- `/jobseeker/browse/[id]`: published job detail, candidate application guard (`Application on file` status banner when already applied), and validated cover-letter/optional PDF resume application flow.
- Candidates can open **Report this listing** on the job detail page to send a confidential report. Admins open **Listing reports** to review the original listing text, dismiss reports, hide or restore listings, and read the decision history. Employers see **Hidden by moderation** on affected listings.
- `/jobseeker/applications`: filterable application history, lifecycle counts, private resume download, withdrawal, and offer review with response deadlines, accept or decline confirmation, and version history. The URL keeps search, status, and page when returning from a job detail. Failed list requests can be retried in place.
- `/jobseeker/applications/[id]`: application timeline, next action, offer responses, and return to the filtered application list.
- `/jobseeker/messages` and `/employer/messages` show application conversations. The application detail view hosts the conversation and supports read receipts.
- `/jobseeker/resumes` and `/jobseeker/career-profile` manage reusable application material. Candidates choose what to share when reviewing an application draft. The career profile page also sets who can see the profile: nobody, employers only or all users.
- `/jobseeker/career-profile` shows the online resume as cards. A pencil or **+ Add** opens a window for one section. Each window saves only its own section.
- `/jobseeker/career-profile/preview` shows the resume with Thai or English headings. **Save as PDF** opens the print window of the browser. The print rules in `globals.css` leave out everything around a `.print-document`.
- `/dashboard/people` lists the profiles shared with the signed-in account. Employers can write to a person about an open job from `/dashboard/people/[id]`.
- `/jobseeker/interviews`: candidate schedule with timezone-aware dates, attendance actions, reschedule proposals, `.ics` invites, and recorded interview outcomes.
- `/employer/jobs`: live owner-scoped listing dashboard with status counts, debounced keyword search (`search`), applicant, shortlisted, and hiring progress, a keyboard-scrollable table region with sticky headers, pagination, and publish/close actions guarded by `<ConfirmActionDialog>`.
- `/employer/jobs/import`: checks a CSV file, shows every job with what to correct, and then saves all as drafts. The page has a template to download.
- `/employer/jobs/new`: validated draft creation form with an optional hiring target.
- `/employer/jobs/[id]/edit`: owner-scoped edit form for open listings. The listing closes when accepted offers reach its hiring target, including when a new target matches the number already hired.
- `/employer/jobs/[id]/applicants`: owner-scoped applicant pipeline with search, status filters, private resume download, interview scheduling, and job offers for shortlisted candidates. Employers set response deadlines, withdraw pending offers, and review previous versions.
- `/employer/applications/[id]`: participant-scoped application detail with cover letter, timeline, next action, resume access, and offer creation when eligible.
- Application details also support self-service interview booking, offer approval, and onboarding tasks after offer acceptance. The employer applicant pipeline supports recruiter assignment and comparing up to three candidates.
- In **Recruiting team**, employers can edit the onboarding template for their own workspace. Each task has a title, an employer or candidate assignee, and a due date offset. The template is copied when an offer is accepted.
- **Download CSV** on the workspace and per-listing hiring reports exports the applied date range, stage counts, conversions, and average time to hire. The per-listing file includes the listing ID.
- When an offer expires while its confirmation is open, the candidate sees the expiry message in their selected language. The application reloads and removes the response buttons.
- `/employer/team` manages recruiter invitations and workspace permissions. Hiring reports under `/employer/jobs` show stage durations and conversion.
- `/employer/moderation-appeals` and `/admin/moderation-appeals` let employers submit appeals and admins resolve them.

Open the notification center to refresh recent updates. New hiring notifications open the related application, and protected email links return to that application after sign-in.
- `/employer/interviews`: employer schedule with `.ics` invites, rescheduling, decisions on candidate proposals, cancellation, and completion or no-show after the scheduled end.
- `/admin/dashboard`: admin analytics dashboard with platform stats, CSV report export, Recharts growth area chart, user distribution pie chart, monthly totals of closed employer accounts, searchable/paginated platform user directory (`GET /api/v1/admin/users`) with role mutation and account suspension/reactivation actions (`PATCH /api/v1/admin/users/{id}`) protected by `<ConfirmActionDialog>`, searchable/paginated immutable audit history (`GET /api/v1/admin/audit-entries`), and recent activity feed.

All routes under `(dashboard)` share `src/app/(dashboard)/layout.tsx`, `DashboardSessionHeader`, and `DashboardRoleGuard`, which hydrate the authenticated user via Zustand (`useAuthStore` -> `GetCurrentUser`), enforce role-scoped route access, open the `<AccountSettingsDialog>` modal (`PATCH /api/v1/auth/profile`), host the `<NotificationCenterDropdown>` database notification center with unread count badge and mark-all-read action, render role-scoped workspace navigation links, and execute session sign-out via `LogoutUser`.

The admin dashboard chart components are loaded client-side with `next/dynamic({ ssr: false })` because Recharts needs browser layout dimensions for responsive charts.

## UI Preview

These are the reference pictures of the browser tests, taken with demo data. CI fails when a page no longer looks like its picture, so they stay current. The grey column hides dates, which change every day.

### Jobseeker Browse

![Jobseeker browse dashboard](./e2e/__screenshots__/00-role-entry.visual.spec.ts/jobseeker-desktop.png)

### Employer Jobs

![Employer jobs dashboard](./e2e/__screenshots__/00-role-entry.visual.spec.ts/employer-desktop.png)

### Admin Dashboard

![Admin analytics dashboard](./e2e/__screenshots__/00-role-entry.visual.spec.ts/admin-desktop.png)

## Docker Development

Docker Compose is owned by the project root at `..\docker-compose.yml`.
It runs:

- `laravel-api`: PHP 8.4-FPM + Nginx on port `8000`
- `queue-worker`: Laravel Redis queue worker for application lifecycle notifications
- `nextjs-app`: Node 24 on port `3000`
- `mysql`: MySQL 8.4 with persistent volume
- `redis`: Redis 7 for cache and queues
- `mailpit`: email testing, UI on port `8025`

Run the full stack:

```powershell
cd ..
docker compose up --build
```

The development container keeps Linux-compatible dependencies in an isolated
`/app/node_modules` volume. On startup, `docker/dev-start.sh` compares the
current `package-lock.json` hash and runs `npm ci` only when that lockfile has
changed, preventing stale packages after dependency updates.

Useful URLs:

- Frontend: `http://localhost:3000`
- Laravel API: `http://localhost:8000`
- Mailpit: `http://localhost:8025`

Both Laravel and Next.js source folders are bind-mounted for hot reload in development.

## Project Structure

```text
src/
  app/
    (auth)/
      login/page.tsx
      register/page.tsx
    (dashboard)/
      layout.tsx
      admin/dashboard/page.tsx
      employer/interviews/page.tsx
      employer/jobs/page.tsx
      employer/jobs/new/page.tsx
      employer/jobs/[id]/edit/page.tsx
      employer/jobs/[id]/applicants/page.tsx
      jobseeker/browse/page.tsx
      jobseeker/browse/[id]/page.tsx
      jobseeker/applications/page.tsx
      jobseeker/interviews/page.tsx
    layout.tsx
    page.tsx
  features/
    auth/
      domain/
      application/
      infrastructure/
      composition/
      presentation/
        components/
        hooks/
        schemas/
        store/
    jobs/
    employer/
    applications/
    interviews/
    admin/
    notifications/
  infrastructure/http/apiClient.ts
  infrastructure/http/generated/openapi.ts
  proxy.ts
```

## Clean Architecture Flow

Each feature uses the same inward dependency direction:

```text
App Router page / Zustand store
  -> application use case
    -> repository interface
      <- Axios or in-memory repository implementation
    -> domain entity
```

The `composition/` folder is the only place that constructs a repository implementation and injects it into use cases. Authentication, public job browsing, employer job management, job applications, interviews, and admin analytics/audit history use Laravel HTTP repositories. Admin adapters map generated OpenAPI DTOs into feature-owned domain entities before presentation components format them for display.

ESLint prevents Domain and Application files from importing React, Next.js, Zustand, Axios, presentation, or infrastructure code.

## Important Files

- `src/features/auth/domain/navigation/roleNavigation.ts`: pure domain rules for role redirects, workspace navigation items, and active route matching
- `src/features/auth/application/use-cases/`: framework-independent auth operations
- `src/features/auth/application/ports/AuthRepository.ts`: auth repository contract
- `src/features/auth/infrastructure/http/LaravelAuthRepository.ts`: Laravel API adapter
- `src/features/auth/composition/authDependencies.ts`: auth composition root
- `src/features/auth/presentation/store/authStore.ts`: Zustand presentation state
- `src/features/auth/presentation/components/DashboardSessionHeader.tsx`: shared dashboard session header, role navigation, and sign-out trigger
- `src/features/jobs/application/use-cases/SearchJobs.ts`: framework-independent job search operation
- `src/features/jobs/infrastructure/http/LaravelJobRepository.ts`: Laravel job-listing adapter
- `src/features/jobs/composition/jobDependencies.ts`: job-listing composition root
- `src/features/employer/application/use-cases/`: framework-independent employer job operations
- `src/features/employer/infrastructure/http/LaravelEmployerJobRepository.ts`: Sanctum-aware employer API adapter
- `src/features/employer/presentation/components/EmployerJobForm.tsx`: shared validated create/edit form
- `src/features/applications/application/use-cases/`: submission, candidate history/withdrawal, resume access, employer review, and status-transition operations
- `src/features/applications/infrastructure/http/LaravelJobApplicationRepository.ts`: application API adapter
- `src/features/applications/presentation/components/JobApplicationForm.tsx`: validated cover-letter form
- `src/features/interviews/domain/calendar/interviewCalendarInvite.ts`: pure RFC 5545 iCalendar (`.ics`) builder for interview invites
- `src/features/admin/application/use-cases/GetAdminDashboard.ts`: framework-independent analytics query
- `src/features/admin/application/use-cases/ListAdminAuditEntries.ts`: framework-independent audit-history query
- `src/features/admin/infrastructure/http/LaravelAdminDashboardRepository.ts`: admin-only Laravel analytics adapter
- `src/features/admin/infrastructure/http/LaravelAdminAuditLogRepository.ts`: generated-contract-aware audit adapter
- `src/features/admin/composition/adminDependencies.ts`: admin analytics composition root
- `src/infrastructure/http/apiClient.ts`: shared Axios transport
- `src/proxy.ts`: cookie-based protected route guard for admin, employer, and jobseeker pages
- `src/app/(auth)/login/page.tsx`: login form and role redirect mapping
- `src/app/(dashboard)/layout.tsx`: shared layout wrapping all protected dashboard routes with the session header
- `src/app/(dashboard)/jobseeker/browse/page.tsx`: jobseeker browsing UI
- `src/app/(dashboard)/jobseeker/applications/page.tsx`: candidate application history and withdrawal UI
- `src/app/(dashboard)/jobseeker/interviews/page.tsx`: candidate interview schedule and confirmation UI
- `src/app/(dashboard)/employer/jobs/page.tsx`: live employer listing dashboard and lifecycle actions
- `src/app/(dashboard)/employer/jobs/[id]/applicants/page.tsx`: employer applicant pipeline
- `src/app/(dashboard)/employer/interviews/page.tsx`: employer interview coordination UI
- `src/app/(dashboard)/admin/dashboard/page.tsx`: admin analytics dashboard with Recharts area and pie charts

## API Contract

The Laravel repository adapter expects this API wrapper:

```ts
{
  success: boolean;
  data: T;
  message: string;
  errors: Record<string, string[]> | null;
}
```

## Scripts

```powershell
npm run dev
npm run build
npm run generate:api-types
npm run start
npm run lint
npm run test
npm run test:coverage
```

Use `npm.cmd` on Windows PowerShell if the `.ps1` shim is blocked:

```powershell
npm.cmd run lint
npm.cmd run build
```

## Verification

Run the isolated browser workflow from the repository root:

```bash
bash scripts/test-e2e.sh
```

The Playwright suite covers role entry and responsive layouts, candidate applications, applicant pipelines, interview scheduling, offers, onboarding, delegated recruiting, and moderation. The E2E stack runs Next.js, Laravel, and Mailpit with an isolated SQLite database. The report is written to `frontend/playwright-report/`, with traces, screenshots, and video for failures.

The applicant loading and offer tests verify that summary cards use placeholders until counts arrive and that a withdrawn offer refreshes on the candidate's application detail page after a stale response attempt. In the [direct-scheduling journey](e2e/continuous-hire.spec.ts), the candidate views the offer in English and Thai before accepting it. Both dashboards then show the candidate as hired.

Playwright and its Docker image are pinned to `1.66.1`; keep those versions aligned when upgrading.

CI fails the production dependency audit on low or higher severity. A separate audit includes build and test dependencies and fails on high or critical findings. Lower-severity development findings appear in the audit output.

Run these checks from `frontend/` before pushing changes.

```powershell
npm run lint
npx next typegen
npx tsc --noEmit
npm run test:coverage
npm run build
cd ..
docker compose config --quiet
```

`npm run test:coverage` uses V8 to measure production TypeScript in `src/`. Test files, declaration files, and generated OpenAPI types are excluded. Vitest discovers tests under `src/` and `tests/`. Journey tests use the repository's `backend/resources/openapi.json` to build representative API responses. CI uses Node.js 24.24.0 and fails if line coverage falls below 90% or branch coverage falls below 85%. Vitest defaults to four workers.

`npm run weigh` starts the finished build with a small stand-in API and prints how many compressed kilobytes a first visit to each page downloads. Add `-- --check` to fail when a page passes its limit in `scripts/page-weight-limits.json`, as CI does. Raise a limit only when the extra size is worth it, and say why in the pull request.

Thai texts live in `src/infrastructure/localization/thaiMessages.ts`. Browsers download that file only for Thai pages. English pages must not import it directly.

The coverage run writes `coverage/coverage-summary.json`, `coverage/lcov.info`, and `coverage/lcov-report/index.html`. See the [current local review](../docs/TASK_LOG.md#documentation-review) and [historical SonarQube results](../README.md#verification-progress).

## AI Disclosure

This project was scaffolded and iterated with AI assistance. The generated code was reviewed through linting and production build checks.
