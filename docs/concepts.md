# From job search to the first day

Mali wants a design job in Bangkok. Arun owns a listing with one opening. Dao helps him review applications. Follow their decisions through the browser and the records that each person can see.

[README](../README.md) · [Guide index](#guide-index) · [API contract](../backend/resources/openapi.json) · [Verification record](TASK_LOG.md#documentation-review)

[![Mali selects a listing, sends a resume, schedules an interview and meets the hiring team](architecture/hiring-journey.png)](architecture/hiring-journey.png)

The illustration shows a fictional journey. For actual screens see the [UI previews](../frontend/README.md#ui-preview). Paths in this walkthrough use the [API routes](../backend/routes/api.php) under `/api/v1` unless otherwise noted.

## 1. Arun publishes and Mali searches

Arun previews a draft under **Employer jobs** and publishes it with `POST /employer/job-listings/{id}/publish`. The [owner check and lock](concepts/publication.md) protect the update. A published job still needs an eligible employer and an open deadline. The [sitemap](concepts/sitemap.md) and public catalog reflect eligibility.

On the [server-rendered catalog](concepts/public-rendering.md) at `/jobs`, Mali selects filters and applies them. The [search adapter](../frontend/src/features/jobs/infrastructure/http/LaravelJobRepository.ts) requests `GET /job-listings`. She can open a result, change a filter after an empty page or return to the results. A [bookmark](concepts/bookmarks.md) saves one job. A [saved search](concepts/digests.md) can notify her of future matches. Neither takes the last place.

## 2. Mali registers and verifies her address

Mali chooses jobseeker and submits her name, email, password and confirmation via `POST /auth/register`. The [registration rules](concepts/registration.md) exclude admin. The server signs her in. On a later login the browser gets `/sanctum/csrf-cookie` outside the API prefix and posts to `/auth/login`. The [dashboard guard](concepts/route-guards.md) checks the current user before showing protected content.

She opens the verification email, follows the signed verification flow and checks her status again. An expired link calls for a new one. An employer using [two-factor sign-in](concepts/two-factor.md) may also need an authenticator code. A candidate can save a draft while waiting for verification.

## 3. Mali reviews and submits

In the [application form](../frontend/src/features/applications/presentation/components/JobApplicationForm.tsx), Mali edits a cover letter, answers screening questions and selects a PDF. Autosave waits 1.5 seconds after eligible edits. **Review application** captures her answers. Confirmation sends a [multipart request](../frontend/src/features/applications/infrastructure/http/LaravelJobApplicationRepository.ts#L95-L114). The server derives her ID from the session.

```mermaid
sequenceDiagram
    actor Mali
    participant UI as Next.js form
    participant API as Laravel
    participant DB as Database
    Mali->>UI: Confirm reviewed application
    UI->>API: POST listing application
    API->>DB: Check publication and prior application
    alt Eligible
        API->>API: Prepare optional private resume
        API->>DB: Lock listing and recheck questions
        alt Current answers and unique pair
            API->>DB: Create application and remove draft
            DB-->>API: Commit
            API->>API: Request employer notification
            API-->>UI: 201 and application
        else Changed questions
            API-->>UI: 422 and screeningVersion
        end
    else Already applied
        API-->>UI: Reject duplicate
    end
```

On HTTP 201 the [detail page](<../frontend/src/app/(dashboard)/jobseeker/browse/[id]/page.tsx#L216-L222>) records the returned application and switches to its submitted state. The [submission operation](../backend/app/Application/JobApplications/UseCases/SubmitJobApplication.php) can remove a prepared file after a failed write. Files and SQL have separate failure modes. A successful application can still have a [quarantined resume](concepts/file-scanning.md). Confirm the record through `GET /jobseeker/applications` after a lost response. Check the [timeline](concepts/timeline.md) before retrying.

[![A listing and a candidate meet in one application, which can have interviews, offers and tasks](architecture/database-erd.svg)](architecture/database-erd.svg)

The diagram selects relationships from [96 migrations](../backend/database/migrations). The application ID persists through hiring. Its unique candidate and listing pair survives withdrawal. Offer history has separate rows. A draft, a private file and a queued message each have their own lifetime.

## 4. Dao reviews and books a meeting

Dao selects Arun’s [workspace](concepts/workspace.md). The client sends the owner identifier on supported calls. Server permissions decide whether Dao may read the applicant list or make changes. The list at `GET /employer/job-listings/{id}/applications` can filter by stage. [Loading placeholders](concepts/loading.md) keep an unfinished count distinct from zero.

Dao opens the detail, leaves a [private note](concepts/notes.md) and sends a [message](concepts/messages.md) that Mali can read. A `PATCH /employer/applications/{id}/status` can shortlist her. The candidate can withdraw while active through `PATCH /jobseeker/applications/{id}/withdraw`, which can cancel pending commitments.

| Meeting path | Decision and result |
| --- | --- |
| Direct scheduling | `POST /employer/applications/{id}/interviews` checks the shortlist, time and participants. Both sides can review the appointment. |
| Candidate chooses | Read `GET /job-applications/{id}/times`, then reserve with `POST /job-applications/{id}/times/{choice}`. The [locked reservation](concepts/slot-booking.md) can return the original interview on repeat. |
| Conflict or reschedule | Refresh the options. Review [proposal and confirmation rules](../backend/README.md#interview-scheduling-contract) and download a fresh [calendar invite](concepts/calendar.md). |
| Interview outcome | A private [scorecard](concepts/scorecards.md) supports review. Recording a no-show alone does not hire or reject Mali. |

## 5. Arun makes an offer and Mali accepts

Dao can propose terms for [owner review](concepts/offer-review.md). Direct issue uses `POST /employer/applications/{id}/offers`. Mali opens the current terms and confirms `accept` or `decline` as the decision in `PATCH /jobseeker/applications/{id}/offers/{offer}`. The [controller](../backend/app/Http/Controllers/Api/JobOfferController.php) returns the updated application on success.

[![Accepting the last opening locks the application and listing, creates tasks, closes the listing and then requests notification](architecture/offer-decision.svg)](architecture/offer-decision.svg)

| Situation | Persisted outcome | What to do |
| --- | --- | --- |
| Current offer accepted with space | Hired, checklist initialized, active interviews cancelled. Filling the target closes the listing. | Check both dashboards and the assigned tasks. |
| Declined | Offer declined, application stage retained. | Check offer history before discussing revised terms. |
| Expired, revoked or replaced | Domain refusal returns 422. The attempted decision does not create a hire. | Refresh the offer and review the latest terms. |
| Same decision repeated on the same current offer | The domain returns the existing decision. | Read current state after a lost response. |
| Another candidate took the last opening | Capacity check can refuse acceptance. | Review the posting and contact the hiring team. |

The [acceptance transaction](concepts/hiring.md) creates a snapshot of [onboarding tasks](concepts/onboarding.md). Both participants read `GET /job-applications/{id}/onboarding` and complete their own items with `POST /job-applications/{id}/onboarding/{task}`. The [browser journey](../frontend/e2e/hiring-to-onboarding.spec.ts) checks that the two participants see progress from one of two to two of two. The [MySQL suite](../backend/tests/Integration/JobWorkflowConcurrencyTest.php) tests races separately.

## 6. An administrator investigates

A visitor reports an opening via `POST /job-listings/{id}/reports`. An admin reviews the report and posts a decision to `/admin/job-listing-reports/{report}/decisions`. The owner can [appeal a decision](concepts/appeals.md). For account problems, compare the restricted [audit history](concepts/audit.md) with the current role and suspension state.

| Symptom | First safe check | Boundary |
| --- | --- | --- |
| Application saved but no email | Check the in-app record, channel choices, [quiet hours](concepts/quiet-hours.md), worker status and local Mailpit. | A successful API response cannot prove SMTP delivery. |
| Resume pending | Check the scan status and scheduler. An unavailable scanner can retry after five minutes. | Do not bypass quarantine. |
| Dashboard totals look old | Compare [stage cohorts](concepts/stage-reports.md) and [invitation cache scope](concepts/invitation-cache.md). | A slow cold recount and stale information require different evidence. |
| Repeated failures | Match request time and route to [monitoring events](concepts/monitoring.md). Check failed jobs and [scheduled runs](concepts/scheduler.md). | Preserve private logs locally. A configured alert does not demonstrate delivery. |

## Evidence and scope

**Implemented and verified locally** — The [review log](TASK_LOG.md#documentation-review) gives the scope of database, browser, API and component checks. The [architecture tests](../backend/tests/Unit/Architecture/CleanArchitectureTest.php) check dependency boundaries. They cannot verify business outcomes on their own.

**Configured or optional** — [Invitation caching](concepts/invitation-cache.md), [Slack delivery](concepts/alerts.md), SonarCloud coverage and [staging publication](concepts/pipeline.md) require additional setup. The local browser journey uses its own [delivery and storage settings](concepts/browser-tests.md).

**Runtime unverified here** — Treat source walkthroughs outside those checks as descriptions of the implementation. No production restore, external delivery or performance result is implied. See [Batch J](BATCH_J_PERFORMANCE.md) and [Batch K](BATCH_K_DATABASES.md) for dated performance experiments and deployment caveats.

## Guide index

Start with [registration](concepts/registration.md) or jump to a question. Each page links to its neighboring guides. Checks describe expected behavior. The [dated review](TASK_LOG.md#documentation-review) records actual executions.

### Access and architecture

| Guide | Question |
| --- | --- |
| [Registration](concepts/registration.md) | Can a visitor create an administrator account? |
| [Email verification](concepts/verification.md) | Why can Mali save a draft before she can submit? |
| [Session cookies and CSRF](concepts/session.md) | Why does sign-in start with a GET? |
| [Two-factor sign-in](concepts/two-factor.md) | Why does a valid password sometimes lead to another field? |
| [Password recovery](concepts/recovery.md) | Why does requesting a reset give the same response for different accounts? |
| [Login request limits](concepts/request-limits.md) | Why does the same address hit a limit on one network? |
| [Sign-in form feedback](concepts/form-errors.md) | Why is the first code prompt shown without a red warning? |
| [Frontend dependencies](concepts/frontend-composition.md) | How does the login button reach Laravel? |
| [Backend dependency direction](concepts/clean-architecture.md) | Which layer decides whether Mali can apply twice? |
| [Backend dependency injection](concepts/injection.md) | Where is the database implementation chosen? |
| [Recruiting workspace permissions](concepts/workspace.md) | Can a recruiter switch to another company by choosing an ID? |

### Discovery and presentation

| Guide | Question |
| --- | --- |
| [Dashboard access](concepts/route-guards.md) | Why can the dashboard ask someone to sign in again? |
| [Accessible loading states](concepts/loading.md) | Why show placeholder rows instead of zero applicants? |
| [Language and dates](concepts/localization.md) | Why can a deadline look different from an appointment? |
| [Theme persistence](concepts/appearance.md) | Will my color choice survive a reload? |
| [Company profiles](concepts/company-profiles.md) | Why is a company logo missing from a public page? |
| [Reusable listing templates](concepts/listing-templates.md) | Can a team reuse a description without reviving an old deadline? |
| [Listing visibility](concepts/publication.md) | Why can a published job disappear from results? |
| [Application deadline days](concepts/deadlines.md) | Does a deadline of Friday include Friday evening? |
| [New recruiting rounds](concepts/recruiting-rounds.md) | How can Mali apply again when the same job reopens? |
| [Filtered search and pages](concepts/search.md) | How does a location choice change the jobs Mali sees? |
| [Search timing and stale responses](concepts/search-timing.md) | Can a slow search replace newer results? |
| [Server-rendered job pages](concepts/public-rendering.md) | What happens when Mali follows a shared link? |
| [Public job links](concepts/sitemap.md) | Will every opening appear in a search engine? |
| [Personalized suggestions](concepts/recommendations.md) | What does a first-time visitor to recommendations see? |
| [Saved jobs](concepts/bookmarks.md) | Does bookmarking a listing apply for it? |
| [Saved search digests](concepts/digests.md) | Why does a scheduled search sometimes stay quiet? |
| [Weekly goals](concepts/weekly-goals.md) | Which week gets credit for a Sunday night application? |

### Applications and private data

| Guide | Question |
| --- | --- |
| [Career profile snapshots](concepts/career-profile.md) | Will editing a profile change what a previous employer sees? |
| [Draft autosave](concepts/drafts.md) | What if Mali edits a cover letter in two tabs? |
| [Review and screening questions](concepts/screening.md) | Can an employer change questions while a candidate is writing? |
| [Submitting once](concepts/submission.md) | What if the network fails just after Apply? |
| [Resume ownership and cleanup](concepts/resume-storage.md) | Does changing a saved resume replace an earlier submission? |
| [PDF quarantine](concepts/file-scanning.md) | Why is an uploaded resume unavailable? |
| [Application timeline](concepts/timeline.md) | How can two offers appear in one history? |
| [Personal data export](concepts/data-export.md) | What does Mali receive when she requests her data? |
| [Candidate account closure](concepts/closure.md) | Can Mali close her account before finishing onboarding? |
| [Future recruiting consent](concepts/talent-consent.md) | Can an employer keep contacting a past applicant through the talent pool? |

### Recruiting decisions

| Guide | Question |
| --- | --- |
| [Application stages](concepts/stages.md) | Must every applicant pass through Reviewing? |
| [Withdrawing an application](concepts/withdrawal.md) | What happens to a pending interview when Mali leaves the process? |
| [Duplicate recruiter notes](concepts/notes.md) | Can a retry create two copies of the same note? |
| [Conversation read position](concepts/messages.md) | Why does a new reply remain unread after opening an older message? |
| [Recruiter filter presets](concepts/filter-presets.md) | Why did a saved view disappear after a team switch? |
| [Private recruiter tasks](concepts/follow-ups.md) | Can another recruiter see my reminder? |
| [Workload redistribution](concepts/workload.md) | What if a recruiter goes on leave after a preview? |
| [Scheduled reassignment](concepts/scheduled-plans.md) | Can a queued handover still apply after staffing changes? |
| [Recruiting deadlines](concepts/stage-reminders.md) | Why did the recruiter receive a second stage reminder? |
| [Interview scheduling](concepts/interviews.md) | Can two employers book Mali for the same time? |
| [Interview reservations](concepts/slot-booking.md) | What if Mali taps the same interview time twice? |
| [Reschedule proposals](concepts/rescheduling.md) | Does requesting another time cancel the original appointment? |
| [Calendar invitations](concepts/calendar.md) | How does a calendar recognize a rescheduled interview? |
| [Interview scorecards](concepts/scorecards.md) | What if a rubric changes during scoring? |
| [Internal offer approval](concepts/offer-review.md) | Does an approved draft mean the candidate has accepted? |
| [Offer deadlines](concepts/offer-expiry.md) | Can a candidate accept an offer left open in an old tab? |
| [Offer extensions](concepts/extensions.md) | Does asking for more time change the expiry immediately? |
| [Offer acceptance and capacity](concepts/hiring.md) | What if two candidates accept the last opening? |
| [Onboarding checklists](concepts/onboarding.md) | Can a template change alter Mali’s existing tasks? |
| [Hiring conversion cohorts](concepts/hiring-funnel.md) | Why does a hire today appear in last month’s report? |
| [Hiring time reports](concepts/stage-reports.md) | Why can the team’s median look good while people are waiting? |

### Administration and data

| Guide | Question |
| --- | --- |
| [Account changes and audit history](concepts/audit.md) | Who changed an employer’s role? |
| [Moderation appeals](concepts/appeals.md) | Can an employer dispute a hidden listing? |
| [Bounded list queries](concepts/eager-loading.md) | Does each additional applicant cost another database trip? |
| [Invitation pagination](concepts/invitation-cursors.md) | Can a recruiter reuse a page link after switching teams? |
| [Invitation totals in Redis](concepts/invitation-cache.md) | Why can one workspace’s invitation totals load faster on a second visit? |
| [Concurrent cache misses](concepts/cache-rebuild.md) | What if several recruiters open a cold inbox together? |
| [Evolving offer storage](concepts/schema-history.md) | How can older applications retain an offer after a schema change? |

### Delivery and operations

| Guide | Question |
| --- | --- |
| [Queued notifications](concepts/queue.md) | Why can an employer see an application before receiving mail? |
| [Mail delivery receipts](concepts/mail-receipts.md) | Can a retry send a second email? |
| [Quiet hours](concepts/quiet-hours.md) | Why is a notification delayed overnight? |
| [Notification history](concepts/notification-history.md) | Why does the unread badge stay high after filtering? |
| [Scheduled work and retention](concepts/scheduler.md) | Why did a reminder stop arriving even though the site loads? |
| [Server and database diagnostics](concepts/monitoring.md) | How can support tell a slow query from a failed request? |
| [Optional Slack alerts](concepts/alerts.md) | Will a failed webhook block a hiring decision indefinitely? |
| [HTTP routing and Docker DNS](concepts/networking.md) | Why does a browser call port 3000 for a Laravel route? |
| [Nginx and PHP](concepts/web-entry.md) | Why might a request fail before Laravel validation? |

### Verification and releases

| Guide | Question |
| --- | --- |
| [OpenAPI compatibility](concepts/contracts.md) | How does a new API field reach the browser? |
| [Database test isolation](concepts/isolated-tests.md) | How can a developer exercise account closure safely? |
| [Testing simultaneous acceptances](concepts/concurrent-hiring.md) | How can a reviewer prove that only one candidate gets the last place? |
| [Browser test boundaries](concepts/browser-tests.md) | What does a green hiring journey prove? |
| [Automated accessibility checks](concepts/accessibility.md) | Can a dashboard appear healthy while a dialog is inaccessible? |
| [Coverage and dependency checks](concepts/quality-gates.md) | Can the frontend tests pass while CI fails? |
| [CI and staging gates](concepts/pipeline.md) | Does pushing a branch deploy the job board? |
| [Staging rollback](concepts/rollback.md) | What happens if an update fails its candidate check? |
| [Restoring private documents](concepts/restore.md) | Is a database backup enough to recover a resume? |

[Back to README](../README.md) · [Backend architecture](../backend/docs/ARCHITECTURE.md) · [Server checklist](SERVER_CHECKLIST.md)
