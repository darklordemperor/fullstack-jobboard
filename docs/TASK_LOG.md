# JobBoard task log

Use this log for work in progress and completed tasks. [Next tasks](NEXT_TASKS.md) lists the proposals. The first two batches are retrospective entries reconstructed from local commits and test results. Dates use Bangkok time.

## Batch S progress

**Batch S · 8 of 8 tasks completed locally · 26 December 2026** — An online resume filled in through pop-up windows. See the [backlog](NEXT_TASKS.md#batch-s).

## Batch R progress

**Batch R · 3 of 3 tasks completed locally · 26 December 2026** — Profiles that jobseekers can share. See the [backlog](NEXT_TASKS.md#batch-r).

## Batch Q progress

**Batch Q · 10 of 10 tasks completed locally · 26 December 2026** — Fresher jobs, easier search and safer backups. See the [backlog](NEXT_TASKS.md#batch-q).

## Batch P progress

**Batch P · Pushed to `jobboard/batch-p`, not merged · 26 December 2026** — Smaller pages, measured speed and activity statistics. See the [backlog](NEXT_TASKS.md#batch-p).

## Batch O progress

**Batch O · Merged in pull request 14 · 26 December 2026** — Sign-in protection, backups, sharing and an installable app. See the [backlog](NEXT_TASKS.md#batch-o).

## Batch N progress

**Batch N · Merged in pull request 2 · 24 December 2026** — Supported runtimes, loading skeletons, release practice and two-factor sign-in. SonarCloud coverage (N05) still needs the owner's token. See the [backlog](NEXT_TASKS.md#batch-n).

## Batch M progress

**Batch M · Merged in pull request 1 · 23 December 2026** — See the [backlog](NEXT_TASKS.md#batch-m).

## Documentation review

### 2026-12-24 · DOC01 · JobBoard learning guide

**Status** — Completed locally. Production dependency audit finding remains open.

**Goal** — Follow a candidate from search to onboarding and show where each decision is made.

**Changes** — Reviewed the 43 reference groups against this checkout. Added 84 guides in seven groups, with a fictional hiring walkthrough, a linked illustration and three SVG diagrams. Updated current runtimes, request routing, CI conditions and closure behavior. Preserved dated benchmarks and repaired five historical links. The reference inventory is a discovery checklist. Wallet accounting, Kafka, Debezium, Angular, Spring and a Prometheus stack have no matching implementation here.

**Files** — [README](../README.md), [walkthrough](concepts.md), [guide directory](concepts), [images](architecture), [API guide](../backend/README.md), [frontend guide](../frontend/README.md), [Batch H links](BATCH_H_RELEASE.md) and this log. Documentation and images only.

**Verification** — Local checks on Windows with Docker Desktop and Node 24.18.0. CI pins Node 24.24.0. Counts from separate suites overlap.

| Check | Result and scope |
| --- | --- |
| Documentation | Checked 2,145 local references in 103 Markdown files, excluding bundled skill manuals. Both indexes and the reciprocal chain cover all 84 guides. Compared 168 excerpts with source and rendered 86 Mermaid blocks in Edge. Parsed and visually reviewed three SVGs and inspected the generated PNG. |
| Browser | `bash scripts/test-e2e.sh` passed 76 checks in 21.1 minutes on isolated SQLite and Mailpit. Chromium passed 68, Firefox and WebKit passed four selected cases each. One staging-only test skipped. Chromium included visual comparisons and automated accessibility scans. |
| SQLite | `docker compose --profile test run --rm backend-test` passed 313 Pest tests with 5,872 assertions. One opt-in recommendation benchmark skipped. Includes OpenAPI and architecture rules. A focused AccountSecurityApiTest rerun passed six tests. |
| MySQL 8.4 | The dedicated concurrency overlay passed 15 tests and 329 assertions, including competing acceptances and single-use recovery codes. |
| PostgreSQL 16 | The isolated database check migrated, reset and reapplied migrations. 310 tests passed with 5,833 assertions. Four skips cover the opt-in benchmark, SQLite demo and two SQLite schema replay cases. |
| Frontend | `npm run test:coverage` passed 1,007 tests in 79 files. Lines 94.40%, branches 89.95%. ESLint, typecheck and production build passed. OpenAPI types generated separately matched the tracked file after line-ending normalization. |
| Configuration | Pint passed 628 files. Actionlint 1.7.12 and eight release-report fixture cases passed. Compose validated development, test, E2E, demo and database overlays. |
| Dependency audit | `npm audit --omit=dev --audit-level=low` failed on one moderate Axios advisory [GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r). The inclusive audit passed its high threshold with the same finding. No dependency changes. |

**Follow-up** — Review the Axios advisory and test a compatible upgrade separately. The local checks do not establish deployed behavior, hosted CI or Sonar results, live Slack or external SMTP delivery, production recovery or fresh performance measurements. The scanner and alert tests use controlled fixtures.

**Git** — Reviewed `jobboard/batch-n` at `7ad8aa1`. Commit `476df00`.

**Update 26 December 2026** — Merged into `jobboard/batch-q`. 40 of 164 multi-line code excerpts had moved or changed since Batch N and were corrected. The guides do not cover the features of Batches O to R yet.

## Batch L progress

**Batch L · 10 of 10 tasks completed locally · 17 December 2026** — [Language, themes and responsive layouts](BATCH_L_UI.md).

## Batch K progress

**Batch K · 10 of 10 tasks completed locally · 16 December 2026** — [Database compatibility and benchmarks](BATCH_K_DATABASES.md). MySQL remains the development default. PostgreSQL runs in an isolated test environment.

## Batch J progress

**Batch J · 10 of 10 tasks completed locally · 16 December 2026** — [Performance and scalability report](BATCH_J_PERFORMANCE.md). MySQL 8.0 was the development database at the time, and N06 later moved it to 8.4. The opt-in Redis path met all four median targets. A cold million-invitation recount still took 19–25 seconds.

## Batch I progress

**Batch I · 10 of 10 tasks completed locally · 16 December 2026** — Recruiters can save workspace filters, restore rubric versions, track private follow-ups and compare historical and current stage ownership. The 100,000-record invitation inbox remains above the proposed latency target.

The [Batch I verification report](BATCH_I_RELEASE.md) records results at `b377c5b`. Focused runs below overlap.

## How to record a task

Add an entry when work starts. Update it after implementation and verification. Preserve the task ID when moving from the backlog. Keep prerequisites separate and link them to the tasks that need them. Record results for the exact checkout tested. If a check was skipped or failed, explain what remains. Keep secrets and candidate data out of the log.

### Entry template

~~~markdown
### YYYY-MM-DD · Task ID · Short title

**Status** — In progress / Blocked / Completed

**Goal** — Describe the user problem and the expected result.

**Changes** — Explain how the behavior changed, important decisions, and any API or database impact.

**Files** — Link the affected source, tests, and migrations.

**Verification** — Record commands, environment, outcomes, and any failures or skipped checks.

**Follow-up** — Document rollout steps, limitations, or remaining work.

**Git** — Add the commit or PR once available and list required prerequisites.
~~~

## 2026-12-12 · Batch A · Discovery and automation

Completed locally on `jobboard/indexed-backlog` from `61d6300` through `57b1258`. The entries describe each commit at the time it was made. Later entries supersede earlier behavior where noted.

**Prerequisites** — `5ff8825` added salary floors and saved-search editing. `c28fa9d` supplied scanning and recruiter reminder services. `e81a788` introduced independent notification channels. `b7b4c36` added shared delivery, assignment, work-mode and recommendation tables or fields. `9b67f2a` supplied recruiter workday and availability settings.

**Batch verification** — The isolated export passed 164 Laravel tests with 4,108 assertions and 714 frontend tests. Frontend lint and type checking passed. The verification notes below identify the behavior covered or inspected. Suite totals apply to the combined export.

**Rollout** — The commits were local. Scanning depends on the scanner configuration. Reminders and digests depend on the scheduler and queue worker.

### A01 · Recover saved-job comparisons

**Git** — `663e165` · 5 files changed

<details>
<summary>Changed files</summary>

- [`frontend/e2e/saved-job-searches.spec.ts`](<../frontend/e2e/saved-job-searches.spec.ts>)
- [`frontend/src/app/(dashboard)/jobseeker/browse/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx>)
- [`frontend/src/features/jobs/presentation/components/SavedJobsComparison.tsx`](<../frontend/src/features/jobs/presentation/components/SavedJobsComparison.tsx>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [`frontend/tests/comparisonRecovery.test.tsx`](<../frontend/tests/comparisonRecovery.test.tsx>)

</details>

**Goal and changes** — Keep a comparison usable when one listing fails to load. Candidates can retry or remove that listing while retaining the other selections. The saved-only control waits for bookmark updates to settle.

**Verification** — Checked failed loading, retry, removal, and the three-job selection limit in the comparison tests.

### A02 · Publish structured job data

**Git** — `ced750e` · 4 files changed

<details>
<summary>Changed files</summary>

- [`frontend/e2e/listing-deadlines.spec.ts`](<../frontend/e2e/listing-deadlines.spec.ts>)
- [`frontend/src/app/jobs/[id]/page.tsx`](<../frontend/src/app/jobs/[id]/page.tsx>)
- [`frontend/src/features/jobs/presentation/jobPosting.ts`](<../frontend/src/features/jobs/presentation/jobPosting.ts>)
- [`frontend/tests/jobPosting.test.ts`](<../frontend/tests/jobPosting.test.ts>)

</details>

**Goal and changes** — Add machine-readable JobPosting JSON-LD to public detail pages. Build it from listing data and omit unavailable information such as an unspecified deadline.

**Verification** — Checked the generated payload in the job posting tests. Search-engine indexing was not measured.

### A03 · Find jobs closing soon

**Git** — `9bbac35` · 24 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Application/JobListings/DTOs/SearchJobListingsData.php`](<../backend/app/Application/JobListings/DTOs/SearchJobListingsData.php>)
- [`backend/app/Application/JobListings/UseCases/SearchJobListings.php`](<../backend/app/Application/JobListings/UseCases/SearchJobListings.php>)
- [`backend/app/Domain/JobListings/Entities/SavedJobSearch.php`](<../backend/app/Domain/JobListings/Entities/SavedJobSearch.php>)
- [`backend/app/Domain/JobListings/ValueObjects/JobListingSearchCriteria.php`](<../backend/app/Domain/JobListings/ValueObjects/JobListingSearchCriteria.php>)
- [`backend/app/Http/Controllers/Api/JobListingController.php`](<../backend/app/Http/Controllers/Api/JobListingController.php>)
- [`backend/app/Http/Requests/Api/JobListings/SavedJobSearchRequest.php`](<../backend/app/Http/Requests/Api/JobListings/SavedJobSearchRequest.php>)
- [`backend/app/Http/Requests/Api/JobListings/SearchJobListingsRequest.php`](<../backend/app/Http/Requests/Api/JobListings/SearchJobListingsRequest.php>)
- [`backend/app/Http/Resources/JobListingSummaryResource.php`](<../backend/app/Http/Resources/JobListingSummaryResource.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingRepository.php`](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingRepository.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/EloquentSavedJobSearchRepository.php`](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentSavedJobSearchRepository.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`frontend/src/app/(dashboard)/jobseeker/browse/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx>)
- [`frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx>)
- [`frontend/src/app/jobs/(search)/page.tsx`](<../frontend/src/app/jobs/(search)/page.tsx>)
- [`frontend/src/features/jobs/application/use-cases/SearchJobs.ts`](<../frontend/src/features/jobs/application/use-cases/SearchJobs.ts>)
- [`frontend/src/features/jobs/domain/entities/JobListing.ts`](<../frontend/src/features/jobs/domain/entities/JobListing.ts>)
- [`frontend/src/features/jobs/infrastructure/http/LaravelJobRepository.ts`](<../frontend/src/features/jobs/infrastructure/http/LaravelJobRepository.ts>)
- [`frontend/src/features/jobs/presentation/components/Deadline.tsx`](<../frontend/src/features/jobs/presentation/components/Deadline.tsx>)
- [`frontend/src/features/jobs/presentation/components/JobListingCard.tsx`](<../frontend/src/features/jobs/presentation/components/JobListingCard.tsx>)
- [`frontend/src/features/jobs/presentation/components/JobSearchFilterPanel.tsx`](<../frontend/src/features/jobs/presentation/components/JobSearchFilterPanel.tsx>)
- [`frontend/src/features/jobs/presentation/publicJobSearch.ts`](<../frontend/src/features/jobs/presentation/publicJobSearch.ts>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [`frontend/tests/discovery.test.tsx`](<../frontend/tests/discovery.test.tsx>)

</details>

**Goal and changes** — Added 3, 7 and 14-day closing windows, closing-soon sorting, and deadline labels. Extended search requests, saved filters, response types, and both public and signed-in search screens.

**Verification** — Covered undated listings sorting last, deadline filters, and badge changes around Bangkok midnight.

### A04 · Monitor recurring work

**Git** — `a96a523` · 7 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Domain/Admin/Enums/MonitoredScheduledTask.php`](<../backend/app/Domain/Admin/Enums/MonitoredScheduledTask.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/console.php`](<../backend/routes/console.php>)
- [`backend/tests/Feature/DiscoveryAutomationTest.php`](<../backend/tests/Feature/DiscoveryAutomationTest.php>)
- [`frontend/src/app/(dashboard)/admin/operations/page.tsx`](<../frontend/src/app/(dashboard)/admin/operations/page.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Recorded private scan and recruiting reminder runs in the operations dashboard. Showed failed and processed counts and warnings when a recorded run becomes overdue.

**Verification** — Simulated a scanner failure followed by recovery. Checked that the recruiter reminder command recorded a successful run. A task with no recorded runs still has a separate empty state.

### A05 · Remind candidates about bookmarked jobs

**Git** — `6fb1ee9` · 12 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Domain/Admin/Enums/MonitoredScheduledTask.php`](<../backend/app/Domain/Admin/Enums/MonitoredScheduledTask.php>)
- [`backend/app/Http/Controllers/Api/NotificationController.php`](<../backend/app/Http/Controllers/Api/NotificationController.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php`](<../backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php>)
- [`backend/app/Notifications/DeadlineNotification.php`](<../backend/app/Notifications/DeadlineNotification.php>)
- [`backend/lang/th.json`](<../backend/lang/th.json>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/console.php`](<../backend/routes/console.php>)
- [`backend/tests/Feature/DiscoveryAutomationTest.php`](<../backend/tests/Feature/DiscoveryAutomationTest.php>)
- [`frontend/src/app/(dashboard)/admin/operations/page.tsx`](<../frontend/src/app/(dashboard)/admin/operations/page.tsx>)
- [`frontend/src/app/(dashboard)/dashboard/notifications/page.tsx`](<../frontend/src/app/(dashboard)/dashboard/notifications/page.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Added 72-hour and 24-hour reminders for saved openings, with channel preferences and delivery records. Rechecked the deadline and application status before sending.

**Verification** — Ran the reminder command repeatedly, changed a deadline, and checked that an application invalidates a pending reminder.

### A06 · Track offer expiry

**Git** — `1cc7b26` · 5 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php`](<../backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php>)
- [`backend/lang/th.json`](<../backend/lang/th.json>)
- [`backend/tests/Feature/DiscoveryAutomationTest.php`](<../backend/tests/Feature/DiscoveryAutomationTest.php>)
- [`frontend/src/features/applications/presentation/components/JobOfferCard.tsx`](<../frontend/src/features/applications/presentation/components/JobOfferCard.tsx>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Added an offer countdown, a candidate reminder before expiry, and recruiter or employer alerts after an unanswered offer expires. Checked the latest offer before delivery.

**Verification** — Covered superseded offers and the transition from pending to expired in the automation tests.

### A07 · Configure individual search digests

**Git** — `34977d7` · 18 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Application/JobListings/UseCases/ManageSavedJobSearches.php`](<../backend/app/Application/JobListings/UseCases/ManageSavedJobSearches.php>)
- [`backend/app/Application/JobListings/UseCases/SendSavedJobSearchDigests.php`](<../backend/app/Application/JobListings/UseCases/SendSavedJobSearchDigests.php>)
- [`backend/app/Domain/JobListings/Entities/SavedJobSearch.php`](<../backend/app/Domain/JobListings/Entities/SavedJobSearch.php>)
- [`backend/app/Domain/JobListings/Repositories/SavedJobSearchRepository.php`](<../backend/app/Domain/JobListings/Repositories/SavedJobSearchRepository.php>)
- [`backend/app/Http/Controllers/Api/SavedJobSearchController.php`](<../backend/app/Http/Controllers/Api/SavedJobSearchController.php>)
- [`backend/app/Http/Requests/Api/JobListings/SavedJobSearchRequest.php`](<../backend/app/Http/Requests/Api/JobListings/SavedJobSearchRequest.php>)
- [`backend/app/Http/Resources/SavedJobSearchResource.php`](<../backend/app/Http/Resources/SavedJobSearchResource.php>)
- [`backend/app/Infrastructure/Notifications/LaravelSavedJobSearchDigestNotifier.php`](<../backend/app/Infrastructure/Notifications/LaravelSavedJobSearchDigestNotifier.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/EloquentSavedJobSearchRepository.php`](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentSavedJobSearchRepository.php>)
- [`backend/app/Notifications/SavedJobSearchDigest.php`](<../backend/app/Notifications/SavedJobSearchDigest.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/console.php`](<../backend/routes/console.php>)
- [`backend/tests/Feature/DiscoveryAutomationTest.php`](<../backend/tests/Feature/DiscoveryAutomationTest.php>)
- [`frontend/src/app/(dashboard)/admin/operations/page.tsx`](<../frontend/src/app/(dashboard)/admin/operations/page.tsx>)
- [`frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx>)
- [`frontend/src/features/jobs/infrastructure/http/LaravelSavedJobSearchRepository.ts`](<../frontend/src/features/jobs/infrastructure/http/LaravelSavedJobSearchRepository.ts>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Saved frequency, delivery time, time zone, and channel on each search. Added instant, daily, and weekly delivery and retained the latest five history entries.

**Verification** — Checked weekly local scheduling, repeated runs, delivery through both channels, and saving settings on one search independently.

### A08 · Escalate unassigned applications

**Git** — `88ba349` · 11 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Controllers/Api/RecruiterWorkdayController.php`](<../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php`](<../backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php>)
- [`backend/app/Notifications/RecruitingSlaReminder.php`](<../backend/app/Notifications/RecruitingSlaReminder.php>)
- [`backend/lang/th.json`](<../backend/lang/th.json>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/api.php`](<../backend/routes/api.php>)
- [`backend/routes/console.php`](<../backend/routes/console.php>)
- [`backend/tests/Feature/DiscoveryAutomationTest.php`](<../backend/tests/Feature/DiscoveryAutomationTest.php>)
- [`frontend/src/app/(dashboard)/employer/workday/page.tsx`](<../frontend/src/app/(dashboard)/employer/workday/page.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Added owner-controlled alert thresholds and optional automatic assignment. The scheduler checks unassigned active applications and records assignment activity. B08 later added workload and capacity checks.

**Verification** — Checked owner permissions, disabled rules, and repeated executions against the same application.

### A09 · Separate work mode from employment type

**Git** — `77ce101` · 52 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Application/JobListings/DTOs/JobListingData.php`](<../backend/app/Application/JobListings/DTOs/JobListingData.php>)
- [`backend/app/Application/JobListings/DTOs/SearchJobListingsData.php`](<../backend/app/Application/JobListings/DTOs/SearchJobListingsData.php>)
- [`backend/app/Application/JobListings/UseCases/CreateJobListing.php`](<../backend/app/Application/JobListings/UseCases/CreateJobListing.php>)
- [`backend/app/Application/JobListings/UseCases/DuplicateJobListing.php`](<../backend/app/Application/JobListings/UseCases/DuplicateJobListing.php>)
- [`backend/app/Application/JobListings/UseCases/SearchJobListings.php`](<../backend/app/Application/JobListings/UseCases/SearchJobListings.php>)
- [`backend/app/Application/JobListings/UseCases/UpdateJobListing.php`](<../backend/app/Application/JobListings/UseCases/UpdateJobListing.php>)
- [`backend/app/Domain/JobListings/Entities/JobListing.php`](<../backend/app/Domain/JobListings/Entities/JobListing.php>)
- [`backend/app/Domain/JobListings/Entities/SavedJobSearch.php`](<../backend/app/Domain/JobListings/Entities/SavedJobSearch.php>)
- [`backend/app/Domain/JobListings/Enums/EmploymentType.php`](<../backend/app/Domain/JobListings/Enums/EmploymentType.php>)
- [`backend/app/Domain/JobListings/Repositories/JobListingRepository.php`](<../backend/app/Domain/JobListings/Repositories/JobListingRepository.php>)
- [`backend/app/Domain/JobListings/ValueObjects/JobListingSearchCriteria.php`](<../backend/app/Domain/JobListings/ValueObjects/JobListingSearchCriteria.php>)
- [`backend/app/Http/Controllers/Api/EmployerJobListingController.php`](<../backend/app/Http/Controllers/Api/EmployerJobListingController.php>)
- [`backend/app/Http/Controllers/Api/JobListingController.php`](<../backend/app/Http/Controllers/Api/JobListingController.php>)
- [`backend/app/Http/Requests/Api/JobListings/SavedJobSearchRequest.php`](<../backend/app/Http/Requests/Api/JobListings/SavedJobSearchRequest.php>)
- [`backend/app/Http/Requests/Api/JobListings/SearchJobListingsRequest.php`](<../backend/app/Http/Requests/Api/JobListings/SearchJobListingsRequest.php>)
- [`backend/app/Http/Requests/Api/JobListings/StoreJobListingRequest.php`](<../backend/app/Http/Requests/Api/JobListings/StoreJobListingRequest.php>)
- [`backend/app/Http/Requests/Api/JobListings/UpdateJobListingRequest.php`](<../backend/app/Http/Requests/Api/JobListings/UpdateJobListingRequest.php>)
- [`backend/app/Http/Resources/EmployerJobListingSummaryResource.php`](<../backend/app/Http/Resources/EmployerJobListingSummaryResource.php>)
- [`backend/app/Http/Resources/JobListingResource.php`](<../backend/app/Http/Resources/JobListingResource.php>)
- [`backend/app/Http/Resources/JobListingSummaryResource.php`](<../backend/app/Http/Resources/JobListingSummaryResource.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingModerationRepository.php`](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingModerationRepository.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingRepository.php`](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingRepository.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/EloquentSavedJobSearchRepository.php`](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentSavedJobSearchRepository.php>)
- [`backend/app/Models/JobListing.php`](<../backend/app/Models/JobListing.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/tests/Fakes/FakeJobListingRepository.php`](<../backend/tests/Fakes/FakeJobListingRepository.php>)
- [`backend/tests/Feature/DiscoveryAutomationTest.php`](<../backend/tests/Feature/DiscoveryAutomationTest.php>)
- [`backend/tests/Feature/OpenApiContractTest.php`](<../backend/tests/Feature/OpenApiContractTest.php>)
- [`frontend/e2e/listing-deadlines.spec.ts`](<../frontend/e2e/listing-deadlines.spec.ts>)
- [`frontend/src/app/(dashboard)/employer/jobs/[id]/edit/page.tsx`](<../frontend/src/app/(dashboard)/employer/jobs/[id]/edit/page.tsx>)
- [`frontend/src/app/(dashboard)/jobseeker/browse/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx>)
- [`frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx>)
- [`frontend/src/app/jobs/(search)/page.tsx`](<../frontend/src/app/jobs/(search)/page.tsx>)
- [`frontend/src/features/employer/application/dto/EmployerJobInput.ts`](<../frontend/src/features/employer/application/dto/EmployerJobInput.ts>)
- [`frontend/src/features/employer/domain/entities/EmployerJobListing.ts`](<../frontend/src/features/employer/domain/entities/EmployerJobListing.ts>)
- [`frontend/src/features/employer/infrastructure/http/LaravelEmployerJobRepository.ts`](<../frontend/src/features/employer/infrastructure/http/LaravelEmployerJobRepository.ts>)
- [`frontend/src/features/employer/presentation/components/EmployerJobForm.tsx`](<../frontend/src/features/employer/presentation/components/EmployerJobForm.tsx>)
- [`frontend/src/features/employer/presentation/schemas/employerJobSchema.ts`](<../frontend/src/features/employer/presentation/schemas/employerJobSchema.ts>)
- [`frontend/src/features/jobs/application/use-cases/SearchJobs.ts`](<../frontend/src/features/jobs/application/use-cases/SearchJobs.ts>)
- [`frontend/src/features/jobs/domain/entities/JobListing.ts`](<../frontend/src/features/jobs/domain/entities/JobListing.ts>)
- [`frontend/src/features/jobs/infrastructure/http/LaravelJobRepository.ts`](<../frontend/src/features/jobs/infrastructure/http/LaravelJobRepository.ts>)
- [`frontend/src/features/jobs/presentation/components/JobListingCard.tsx`](<../frontend/src/features/jobs/presentation/components/JobListingCard.tsx>)
- [`frontend/src/features/jobs/presentation/components/JobListingDetailsPanel.tsx`](<../frontend/src/features/jobs/presentation/components/JobListingDetailsPanel.tsx>)
- [`frontend/src/features/jobs/presentation/components/JobSearchFilterPanel.tsx`](<../frontend/src/features/jobs/presentation/components/JobSearchFilterPanel.tsx>)
- [`frontend/src/features/jobs/presentation/components/SavedJobsComparison.tsx`](<../frontend/src/features/jobs/presentation/components/SavedJobsComparison.tsx>)
- [`frontend/src/features/jobs/presentation/jobListingPresentation.ts`](<../frontend/src/features/jobs/presentation/jobListingPresentation.ts>)
- [`frontend/src/features/jobs/presentation/jobPosting.ts`](<../frontend/src/features/jobs/presentation/jobPosting.ts>)
- [`frontend/src/features/jobs/presentation/publicJobSearch.ts`](<../frontend/src/features/jobs/presentation/publicJobSearch.ts>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [`frontend/tests/discovery.test.tsx`](<../frontend/tests/discovery.test.tsx>)
- [`frontend/tests/jobSearchAndListing.test.tsx`](<../frontend/tests/jobSearchAndListing.test.tsx>)

</details>

**Goal and changes** — Allowed on-site, hybrid, and remote work alongside employment types. Added internships and temporary jobs and retained compatibility with older remote listings.

**Verification** — Checked a full-time remote job, editing saved filters, and structured data for remote internships.

### A10 · Recommend relevant jobs

**Git** — `57b1258` · 11 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Controllers/Api/DiscoveryController.php`](<../backend/app/Http/Controllers/Api/DiscoveryController.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php`](<../backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/api.php`](<../backend/routes/api.php>)
- [`backend/tests/Feature/DiscoveryAutomationTest.php`](<../backend/tests/Feature/DiscoveryAutomationTest.php>)
- [`frontend/e2e/discovery.spec.ts`](<../frontend/e2e/discovery.spec.ts>)
- [`frontend/src/app/(dashboard)/jobseeker/browse/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx>)
- [`frontend/src/features/jobs/presentation/components/Recommendations.tsx`](<../frontend/src/features/jobs/presentation/components/Recommendations.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [`frontend/tests/discovery.test.tsx`](<../frontend/tests/discovery.test.tsx>)

</details>

**Goal and changes** — Ranked open jobs using profile skills, saved searches, and past activity. Explained matches, supported bookmarks and dismissal, and excluded applications and dismissed jobs from results.

**Verification** — Checked ranking reasons, candidate isolation, and exclusion of closed or expired jobs. B03 added restoration and B09 changed caching.

## 2026-12-12 · Batch B · Candidate tools and recruitment analytics

Completed locally from `57b1258` through `31c9191`. The batch changed 60 files. The separate prerequisite `f437282` captured validated search and campaign sources for B10. Older applications can have an unknown source.

**Batch verification** — The isolated export passed 176 Laravel tests with 4,207 assertions, including the optional scale benchmark. The committed frontend passed 724 Vitest tests. Four Chromium journeys passed across discovery and organizer specs. TypeScript, ESLint, Pint, the production build and Git whitespace checks passed. The wider working tree passed 776 frontend tests. Vitest also printed network errors from the simulated browser. SonarCloud was not run because credentials were unavailable.

**Rollout** — Migrations were exercised in isolated test environments. No shared deployment or push was performed. Quiet hours and refresh jobs need an asynchronous queue worker. The benchmark used SQLite. It does not establish production MySQL latency.

### B01 · Validate salary ranges

**Git** — `8321294` · 9 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Requests/Api/JobListings/SavedJobSearchRequest.php`](<../backend/app/Http/Requests/Api/JobListings/SavedJobSearchRequest.php>)
- [`backend/app/Http/Requests/Api/JobListings/SearchJobListingsRequest.php`](<../backend/app/Http/Requests/Api/JobListings/SearchJobListingsRequest.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/tests/Feature/NextBoardTest.php`](<../backend/tests/Feature/NextBoardTest.php>)
- [`frontend/src/app/(dashboard)/jobseeker/browse/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx>)
- [`frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx>)
- [`frontend/src/app/jobs/(search)/page.tsx`](<../frontend/src/app/jobs/(search)/page.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Reject a salary floor above the ceiling in public search and saved searches. Added inline messages in English and Thai and prevented invalid filters from being saved.

**Verification** — Reproduced HTTP 200 for inverted bounds before the fix. The API now returns 422. Equal and one-sided bounds passed. Chromium verified the save control was unavailable for an invalid range.

### B02 · Preview digest schedules

**Git** — `d8cc2b6` · 5 files changed

<details>
<summary>Changed files</summary>

- [`frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx>)
- [`frontend/src/features/jobs/presentation/components/DigestSchedule.tsx`](<../frontend/src/features/jobs/presentation/components/DigestSchedule.tsx>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [`frontend/tests/discovery.test.tsx`](<../frontend/tests/discovery.test.tsx>)
- [`frontend/tests/nextBoard.test.ts`](<../frontend/tests/nextBoard.test.ts>)

</details>

**Goal and changes** — Added a searchable time-zone field and local schedule preview. Prefer the search setting, then the account preference, then Asia/Bangkok. The preview distinguishes instant delivery from scheduled checks.

**Verification** — Tested weekly dates and invalid time zones. Chromium saved a weekly schedule and reopened the search. A scheduled check only produces a digest when eligible matches exist.

### B03 · Restore dismissed recommendations

**Git** — `5391276` · 8 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Controllers/Api/DiscoveryController.php`](<../backend/app/Http/Controllers/Api/DiscoveryController.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php`](<../backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/api.php`](<../backend/routes/api.php>)
- [`backend/tests/Feature/NextBoardTest.php`](<../backend/tests/Feature/NextBoardTest.php>)
- [`frontend/src/features/jobs/presentation/components/Recommendations.tsx`](<../frontend/src/features/jobs/presentation/components/Recommendations.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Added immediate undo and a history of dismissed jobs. Restoration removes only the requesting candidate’s dismissal and refreshes the ranking.

**Verification** — Verified that another candidate cannot remove the original dismissal. Chromium dismissed and restored a recommendation.

### B04 · Keep a private viewing history

**Git** — `b69c23c` · 11 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Controllers/Api/DiscoveryController.php`](<../backend/app/Http/Controllers/Api/DiscoveryController.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php`](<../backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php>)
- [`backend/database/migrations/2026_12_12_140000_recent_views.php`](<../backend/database/migrations/2026_12_12_140000_recent_views.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/api.php`](<../backend/routes/api.php>)
- [`backend/tests/Feature/NextBoardTest.php`](<../backend/tests/Feature/NextBoardTest.php>)
- [`frontend/src/app/(dashboard)/jobseeker/browse/[id]/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/browse/[id]/page.tsx>)
- [`frontend/src/app/(dashboard)/jobseeker/browse/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx>)
- [`frontend/src/features/jobs/presentation/components/RecentViews.tsx`](<../frontend/src/features/jobs/presentation/components/RecentViews.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Recorded visits from signed-in job details. Retained up to 30 distinct listings per candidate, showed closed status, and added individual removal and clearing.

**Verification** — Repeated a visit, checked account isolation, removed a history entry, and opened the recorded job in Chromium.

### B05 · Organize bookmarks with private notes

**Git** — `e7bc1ce` · 10 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Controllers/Api/DiscoveryController.php`](<../backend/app/Http/Controllers/Api/DiscoveryController.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php`](<../backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php>)
- [`backend/database/migrations/2026_12_12_150000_bookmark_notes.php`](<../backend/database/migrations/2026_12_12_150000_bookmark_notes.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/api.php`](<../backend/routes/api.php>)
- [`backend/tests/Feature/NextBoardTest.php`](<../backend/tests/Feature/NextBoardTest.php>)
- [`frontend/src/app/(dashboard)/jobseeker/browse/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx>)
- [`frontend/src/features/jobs/presentation/components/BookmarkNotes.tsx`](<../frontend/src/features/jobs/presentation/components/BookmarkNotes.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Added a private note of up to 2,000 characters and low, normal, or high priority on each bookmark. Candidates can filter by priority and delete a note independently.

**Verification** — Tested cross-account rejection and note deletion. A browser rerun timed out while requesting a session cookie. The final test checks deletion after a reload and passed.

### B06 · Combine upcoming events

**Git** — `ad1932e` · 12 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Controllers/Api/DiscoveryController.php`](<../backend/app/Http/Controllers/Api/DiscoveryController.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php`](<../backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php`](<../backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/api.php`](<../backend/routes/api.php>)
- [`backend/tests/Feature/NextBoardTest.php`](<../backend/tests/Feature/NextBoardTest.php>)
- [`frontend/e2e/organizer.spec.ts`](<../frontend/e2e/organizer.spec.ts>)
- [`frontend/src/app/(dashboard)/jobseeker/browse/page.tsx`](<../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx>)
- [`frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx`](<../frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [`frontend/tests/nextBoard.test.ts`](<../frontend/tests/nextBoard.test.ts>)

</details>

**Goal and changes** — Combined saved-job deadlines, upcoming interviews, and pending offer deadlines into an agenda and monthly calendar. Added iCalendar export with all-day dates and timed events.

**Verification** — Checked candidate isolation, calendar escaping, year-end all-day boundaries, and switching views in Chromium. The calendar currently displays Bangkok time.

### B07 · Defer notifications during quiet hours

**Git** — `69e3b1c` · 16 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Controllers/Api/NotificationController.php`](<../backend/app/Http/Controllers/Api/NotificationController.php>)
- [`backend/app/Infrastructure/Notifications/LaravelJobApplicationNotifier.php`](<../backend/app/Infrastructure/Notifications/LaravelJobApplicationNotifier.php>)
- [`backend/app/Infrastructure/Notifications/LaravelSavedJobSearchDigestNotifier.php`](<../backend/app/Infrastructure/Notifications/LaravelSavedJobSearchDigestNotifier.php>)
- [`backend/app/Infrastructure/Notifications/QuietHours.php`](<../backend/app/Infrastructure/Notifications/QuietHours.php>)
- [`backend/app/Notifications/ApplicationMessageReceived.php`](<../backend/app/Notifications/ApplicationMessageReceived.php>)
- [`backend/app/Notifications/ApplicationNotification.php`](<../backend/app/Notifications/ApplicationNotification.php>)
- [`backend/app/Notifications/SavedJobSearchDigest.php`](<../backend/app/Notifications/SavedJobSearchDigest.php>)
- [`backend/database/migrations/2026_12_12_170000_quiet_hours.php`](<../backend/database/migrations/2026_12_12_170000_quiet_hours.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/api.php`](<../backend/routes/api.php>)
- [`backend/tests/Feature/NextBoardTest.php`](<../backend/tests/Feature/NextBoardTest.php>)
- [`backend/tests/Feature/NotificationsApiTest.php`](<../backend/tests/Feature/NotificationsApiTest.php>)
- [`frontend/e2e/organizer.spec.ts`](<../frontend/e2e/organizer.spec.ts>)
- [`frontend/src/app/(dashboard)/dashboard/notifications/page.tsx`](<../frontend/src/app/(dashboard)/dashboard/notifications/page.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Added local start and end times, an urgent exception for offers and deadlines, and a history of delayed notifications. A delivery key identifies the recipient, notification, and channel to suppress repeated processing.

**Verification** — Tested an overnight interval, urgent bypass, queue delay, and retry handling. Chromium saved quiet hours, reloaded the screen, and disabled them. Live provider delivery remains unverified.

### B08 · Balance recruiter workload

**Git** — `402d6f0` · 8 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Controllers/Api/RecruiterWorkdayController.php`](<../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php`](<../backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php>)
- [`backend/database/migrations/2026_12_12_180000_assignment_capacity.php`](<../backend/database/migrations/2026_12_12_180000_assignment_capacity.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/tests/Feature/NextBoardTest.php`](<../backend/tests/Feature/NextBoardTest.php>)
- [`frontend/src/app/(dashboard)/employer/workday/page.tsx`](<../frontend/src/app/(dashboard)/employer/workday/page.tsx>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

</details>

**Goal and changes** — Added per-recruiter limits, workload counts, and assignment decisions. Prefer the least busy available recruiter and rotate ties. A blank limit is unlimited and zero pauses automatic assignment. Manual assignment remains available.

**Verification** — Covered a full team, a newly available slot, and selection of a less busy qualified recruiter over the next person in rotation.

### B09 · Reduce recommendation latency

**Git** — `df0514a` · 6 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingModerationRepository.php`](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingModerationRepository.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php`](<../backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php>)
- [`backend/app/Infrastructure/Queue/RefreshRecommendations.php`](<../backend/app/Infrastructure/Queue/RefreshRecommendations.php>)
- [`backend/app/Providers/AppServiceProvider.php`](<../backend/app/Providers/AppServiceProvider.php>)
- [`backend/tests/Feature/NextBoardTest.php`](<../backend/tests/Feature/NextBoardTest.php>)
- [`backend/tests/Feature/RecommendationScaleTest.php`](<../backend/tests/Feature/RecommendationScaleTest.php>)

</details>

**Goal and changes** — Replaced loading every eligible listing timestamp with a catalog version and candidate-specific inputs. Streamed scored candidates, added a fast path without signals, and queued refreshes near cache expiry.

**Verification** — The opt-in SQLite fixture checked cold and warm ranking parity. At 10,000 listings, cold and warm requests measured 39.4 ms and 2.6 ms. At 100,000, they measured 405.9 ms and 15.6 ms, compared with 16,054.4 ms and 102.1 ms before the changes. These are individual local runs.

### B10 · Compare hiring outcomes

**Git** — `31c9191` · 12 files changed

<details>
<summary>Changed files</summary>

- [`backend/app/Http/Controllers/Api/RecruiterWorkdayController.php`](<../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php>)
- [`backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php`](<../backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php>)
- [`backend/resources/openapi.json`](<../backend/resources/openapi.json>)
- [`backend/routes/api.php`](<../backend/routes/api.php>)
- [`backend/tests/Feature/NextBoardTest.php`](<../backend/tests/Feature/NextBoardTest.php>)
- [`frontend/e2e/organizer.spec.ts`](<../frontend/e2e/organizer.spec.ts>)
- [`frontend/src/app/(dashboard)/employer/analytics/page.tsx`](<../frontend/src/app/(dashboard)/employer/analytics/page.tsx>)
- [`frontend/src/app/(dashboard)/employer/jobs/page.tsx`](<../frontend/src/app/(dashboard)/employer/jobs/page.tsx>)
- [`frontend/src/features/employer/presentation/recruitmentReport.ts`](<../frontend/src/features/employer/presentation/recruitmentReport.ts>)
- [`frontend/src/infrastructure/http/generated/openapi.ts`](<../frontend/src/infrastructure/http/generated/openapi.ts>)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [`frontend/tests/nextBoard.test.ts`](<../frontend/tests/nextBoard.test.ts>)

</details>

**Goal and changes** — Compared applications received in a Bangkok date range with the preceding equal-length period. Added conversion rates, days to hire, stage backlog, recruiter and source breakdowns, and CSV export. Outcomes reflect current status for each group of applications.

**Verification** — Checked date boundaries, accepted offers, time to hire, workspace isolation, and CSV escaping. Chromium switched comparison periods and downloaded the report.

## Verification reference

Use an isolated test database. For the normal Laravel suite run `docker compose --profile test run --rm backend-test` from the repository root. To include the ranking benchmark, add `-e BENCHMARK_RECOMMENDATIONS=1` before `backend-test`.

From `frontend/`, use `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. With the isolated browser stack running, use `npx playwright test organizer.spec.ts discovery.spec.ts --project chromium` for the four focused journeys.

## 2026-12-12 · Batch C · Reliability and reporting

Each entry uses its unique Git subject prefix as the commit reference. Run git log --oneline --grep=C01 with the relevant ID to locate it. Backend tests use the isolated Compose test profile.

### C01 · Protect unsaved bookmark notes

**Status** — Completed locally

**Goal** — A candidate can type a note, change priority filters, return, and save the original draft. A failed save also preserves the text.

**Changes** — The form used uncontrolled fields that disappeared when a priority filter hid the row. Edits now live in a per-listing draft map. Failed writes retain drafts. Explicit discard and deletion of edited notes ask for confirmation. The browser warns when unloading a dirty page.

**Verification** — Vitest batchC reproduced the missing draft before the change and passed after filtering, a rejected save and retry.

**Follow-up** — Drafts live in memory for the current page. They are not written to browser storage.

**Files**

- [batchC.test.tsx](<../frontend/tests/batchC.test.tsx>)
- [BookmarkNotes.tsx](<../frontend/src/features/jobs/presentation/components/BookmarkNotes.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

### C02 · Make recruiter assignment reasons readable

**Status** — Completed locally

**Goal** — English and Thai views explain selection, full capacity, and unavailability. Existing records still display correctly.

**Changes** — Stored reason code, recruiter ID and active count separately. Owner responses resolve names against current workspace membership. The workday translates capacity and availability messages and handles legacy decision strings.

**Verification** — Pest NextBoardTest filtered by capacity passed 11 assertions including a legacy record and a current recruiter name.

**Follow-up** — Apply the decision fields migration. Former team members use a fallback label.

**Files**

- [2026_12_12_190000_decision_fields.php](<../backend/database/migrations/2026_12_12_190000_decision_fields.php>)
- [AssignmentEscalation.php](<../backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php>)
- [RecruiterWorkdayController.php](<../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [page.tsx](<../frontend/src/app/(dashboard)/employer/workday/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [NextBoardTest.php](<../backend/tests/Feature/NextBoardTest.php>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### C03 · Align digest previews with actual scheduling

**Status** — Completed locally

**Goal** — Shared test cases cover missed times, a digest already sent today, weekly intervals, instant delivery, and a time-zone change. The UI explains when a search is already due.

**Changes** — The preview advanced past a missed time even when the scheduler considered the search eligible. It now displays Due now and keeps weekly and already-sent dates in the future. One JSON fixture drives both test suites.

**Verification** — Two preview cases failed before the fix. All seven batchC Vitest cases and the Pest preview test with 12 assertions passed across six scenarios.

**Follow-up** — A due check still requires matching jobs for delivery.

**Files**

- [digest-schedule.json](<../backend/tests/Fixtures/digest-schedule.json>)
- [batchC.test.tsx](<../frontend/tests/batchC.test.tsx>)
- [NextBoardTest.php](<../backend/tests/Feature/NextBoardTest.php>)
- [DigestSchedule.tsx](<../frontend/src/features/jobs/presentation/components/DigestSchedule.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)

### C04 · Add calendar filters and event links

**Status** — Completed locally

**Goal** — Both views honor the filters, inaccessible records cannot be opened, and candidates can export just the selected events.

**Changes** — Candidate-scoped calendar results link to the listing, interview anchor or offer application. The agenda, month grid and iCalendar download share one selection. Monthly exports also respect the displayed month.

**Verification** — Eight batchC frontend tests passed, including link targets and disabling empty exports. Added an ownership and link assertion to the calendar API test. Full Vitest initially found a duplicate deadline label on Browse. Render the filters only when the calendar has events. The rerun passed.

**Follow-up** — Links use the existing signed-in detail pages and their access checks.

**Files**

- [CandidateOrganizer.php](<../backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [CandidateCalendar.tsx](<../frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [NextBoardTest.php](<../backend/tests/Feature/NextBoardTest.php>)
- [batchC.test.tsx](<../frontend/tests/batchC.test.tsx>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### C05 · Give candidates control over viewing history

**Status** — Completed locally

**Goal** — The API honors the preference across devices. Pausing creates no new entries, resuming records new visits, and clearing affects only the signed-in candidate.

**Changes** — Persist the opt-out on the user. Check it inside the visit transaction and provide a settings control separate from clearing existing history.

**Verification** — NextBoardTest passed 3 cases with 19 assertions including pause, resume and isolation.

**Follow-up** — Migrate before deploying. Existing accounts default to recording.

**Files**

- [2026_12_12_1910000_recent_history_preference.php](<../backend/database/migrations/2026_12_12_1910000_recent_history_preference.php>)
- [CandidateOrganizer.php](<../backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php>)
- [api.php](<../backend/routes/api.php>)
- [DiscoveryController.php](<../backend/app/Http/Controllers/Api/DiscoveryController.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [HistorySetting.tsx](<../frontend/src/features/auth/presentation/components/HistorySetting.tsx>)
- [AccountSettingsDialog.tsx](<../frontend/src/features/auth/presentation/components/AccountSettingsDialog.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [NextBoardTest.php](<../backend/tests/Feature/NextBoardTest.php>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### C06 · Include organizer data in export and account closure

**Status** — Completed locally

**Goal** — Two-account tests prove isolation, exports include the agreed fields, and closure clears the agreed records without allowing delayed notifications to reappear.

**Changes** — Reviewed and isolated account export and closure in prerequisite ebfcdd4. Left the pending message attachment handling unstaged. Stream only owner-scoped notes, priorities, tracking, visits, dismissals and deferral details without internal keys. Remove those records on closure, disable tracking, serialize deferral creation against closure and reject suspended recipients. Explain retained application statuses in settings.

**Verification** — Two Pest tests passed with 20 assertions for download authorization, two-account isolation, deletion and delayed replay.

**Follow-up** — Run the closure migration. File removal uses the prerequisite purge queue. This task covers organizer metadata, not storage maintenance.

**Files**

- [QuietHours.php](<../backend/app/Infrastructure/Notifications/QuietHours.php>)
- [ApplicationNotification.php](<../backend/app/Notifications/ApplicationNotification.php>)
- [EloquentCandidateAccountClosure.php](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentCandidateAccountClosure.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [CandidateDataExportController.php](<../backend/app/Http/Controllers/Api/CandidateDataExportController.php>)
- [AccountSettingsDialog.tsx](<../frontend/src/features/auth/presentation/components/AccountSettingsDialog.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [NextBoardTest.php](<../backend/tests/Feature/NextBoardTest.php>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### C07 · Track deferred notification outcomes

**Status** — Completed locally

**Goal** — A preference change during a delay is honored, failed jobs are visible, and replaying an attempt cannot duplicate a successful notification. Show delivery confirmation only when supported by provider evidence.

**Changes** — Backfill processed attempts and persist pending, suppressed, failed or processed outcomes in history and export. Lock the recipient and attempt, check current channel settings and quiet time, release extended delays, and propagate exceptions for retry. Terminal records block replay.

**Verification** — Four targeted Pest tests passed with 25 assertions including a changed channel, simulated exception, successful retry and repeated invocation.

**Follow-up** — Migrate and restart workers. Processed means the handler returned. External provider receipts and exactly-once behavior across a process crash are not established.

**Files**

- [QuietHours.php](<../backend/app/Infrastructure/Notifications/QuietHours.php>)
- [NotificationController.php](<../backend/app/Http/Controllers/Api/NotificationController.php>)
- [CandidateDataExportController.php](<../backend/app/Http/Controllers/Api/CandidateDataExportController.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [page.tsx](<../frontend/src/app/(dashboard)/dashboard/notifications/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [NextBoardTest.php](<../backend/tests/Feature/NextBoardTest.php>)
- [2026_12_12_192000_deferral_outcomes.php](<../backend/database/migrations/2026_12_12_192000_deferral_outcomes.php>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### C08 · Rebalance existing recruiter workloads

**Status** — Completed locally

**Goal** — The preview shows proposed moves and reasons. Applying it rechecks availability, permissions, and concurrent changes, respects manual exclusions, and records each move.

**Changes** — Propose moves for unavailable or over-limit recruiters, newest assignment IDs first, choosing the least loaded eligible destination with room. Exclusions trigger a new preview. Lock workspace records, recompute the snapshot and reject outdated tokens before assigning and recording each move.

**Verification** — Pest owner workflow passed 9 assertions covering permission loss, exclusion, replay, authorization and activity.

**Follow-up** — Uses the current availability window and active SLA stages. Work stays in place if no qualified target has capacity.

**Files**

- [WorkloadRebalance.php](<../backend/app/Infrastructure/Persistence/Eloquent/WorkloadRebalance.php>)
- [RecruiterWorkdayController.php](<../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php>)
- [api.php](<../backend/routes/api.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [NextBoardTest.php](<../backend/tests/Feature/NextBoardTest.php>)
- [page.tsx](<../frontend/src/app/(dashboard)/employer/workday/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### C09 · Benchmark recommendations with MySQL and Redis

**Status** — Completed locally

**Goal** — Record repeated cold and warm timings at 10,000 and 100,000 listings, median and 95th percentile latency, query counts, and peak memory. Confirm ranking parity, refresh deduplication, and removal of closed or hidden jobs.

**Changes** — Use compose.benchmark.yml with a fresh project, internal network, temporary MySQL 8 and Redis 7 storage, and an actual Laravel queue worker. Run `docker compose -p batchcbench -f compose.benchmark.yml up --build --exit-code-from benchmark` then `docker compose -p batchcbench -f compose.benchmark.yml down`. Five cold rankings bypass the result cache and alternate with five warm reads at each size.

**Verification** — Both sizes passed ranking parity, one queued refresh for two stale reads, worker completion with no failed jobs and removal after moderation or closure. Times in milliseconds, peak PHP allocation 38 MiB throughout.

| Listings | Mode | Median | p95 | SQL per call |
| --- | --- | --- | --- | --- |
| 10,000 | Cold | 215.12 | 302.18 | 18 |
| 10,000 | Warm | 8.29 | 9.19 | 7 |
| 100,000 | Cold | 12115.36 | 12601.31 | 107 |
| 100,000 | Warm | 35.29 | 35.63 | 7 |

**Follow-up** — The nearest-rank p95 is the maximum of five local samples. The 12-second cold path warrants query-plan profiling before production scale. This run used the working checkout.

**Files**

- [compose.benchmark.yml](<../compose.benchmark.yml>)
- [Recommendations.php](<../backend/tests/Benchmarks/Recommendations.php>)

### C10 · Add hiring funnel drill-downs

**Status** — Completed locally

**Goal** — Paginated details, summary counts, and CSV exports reconcile for the selected period. Workspace permissions apply to every request, and switching workspaces clears the prior results.

**Changes** — Apply listing, recruiter, source and stage filters to the same Bangkok cohort that supplies totals and 20-row application pages. Open a group to narrow the report. Changing workspace remounts the dashboard, aborts the old request and drops its filters. CSV uses full selected-period totals across pages. Regenerated the API types.

**Verification** — Two focused Pest cases passed with 22 assertions including a 21-row cohort, boundary dates, workspace denial and a second page. Added a Vitest check for period-specific CSV totals. Chromium downloaded the report.

**Follow-up** — Pages use stable application ID ordering. Each request recomputes the cohort, so live changes can affect later pages.

**Files**

- [RecruitmentAnalytics.php](<../backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php>)
- [RecruiterWorkdayController.php](<../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [NextBoardTest.php](<../backend/tests/Feature/NextBoardTest.php>)
- [recruitmentReport.ts](<../frontend/src/features/employer/presentation/recruitmentReport.ts>)
- [page.tsx](<../frontend/src/app/(dashboard)/employer/analytics/page.tsx>)
- [batchC.test.tsx](<../frontend/tests/batchC.test.tsx>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

## Batch C verification · 2026-12-12

Checked a Git snapshot excluding unrelated local edits. The 41 changed files include one candidate account prerequisite and ten task commits. Each task includes the log and checklist. Use `git log --oneline b8d80f9..HEAD` for the sequence.

- Isolated Compose backend-test ran `vendor/bin/pest --compact` with 182 passed and 4,301 assertions. The opt-in SQLite scale test was skipped. C09 ran the separate MySQL and Redis harness.
- `vendor/bin/pint --test` passed after correcting prerequisite import order and benchmark spacing.
- Frontend `npm run typecheck`, `npm run lint`, `npm run generate:api-types` without drift and `npm run build` passed. `npm test` passed all 735 tests in 57 files after the calendar correction. jsdom printed non-fatal network errors.
- Chromium ran `npx playwright test organizer.spec.ts discovery.spec.ts --project chromium` against isolated services. All four journeys passed. No full cross-browser run. SonarCloud was not run because SONAR_TOKEN was unavailable.
- Deploy migrations before switching traffic and restart notification workers. No push or deployment was performed.

## 2026-12-12 to 2026-12-13 · Batch D · Candidate and recruiter workflows

Each task commit begins with its ID. Tests listed per task ran locally on the working checkout unless specified. Backend checks use the isolated Compose test profile.

### D01 · Navigate calendar months and remember the view · 2026-12-12

**Goal** — Make dates and event counts easy to find across months without losing the selected display mode.

**Git** — 7d94a15

**Status** — Completed locally

**Changes** — Added today, previous and next month controls, a Bangkok date highlight and per-category counts before filtering. Only the display mode is saved on this browser. Storage failures leave the calendar usable.

**Verification** — Vitest batchC and batchD passed 10 tests including December rollover, reopening and filtered exports.

**Follow-up** — No migration required.

**Files**

- [CandidateCalendar.tsx](<../frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [batchD.test.tsx](<../frontend/tests/batchD.test.tsx>)

### D02 · Remove individual hiring filters and label CSV exports · 2026-12-12

**Goal** — Let employers refine one filter at a time and identify the selected cohort in exported data.

**Git** — 165e56c

**Status** — Completed locally

**Changes** — Added one control per filter. Removing a dimension resets pagination while preserving other dimensions. Listing changes and page navigation keep active filters. CSV rows record filter values using the existing formula escaping.

**Verification** — 11 Vitest cases passed, including single-filter removal and a formula-like source label.

**Follow-up** — No migration required.

**Files**

- [recruitmentReport.ts](<../frontend/src/features/employer/presentation/recruitmentReport.ts>)
- [page.tsx](<../frontend/src/app/(dashboard)/employer/analytics/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [batchD.test.tsx](<../frontend/tests/batchD.test.tsx>)

### D03 · Explain and confirm proposed workload moves · 2026-12-12

**Goal** — Make workload changes reviewable before approval, including exclusions and applications that cannot move.

**Git** — e379727

**Status** — Completed locally

**Changes** — Compute before and after counts from the locked workload snapshot. Distinguish unavailable colleagues from exhausted capacity. Each excluded ID can be restored independently. Confirmation lists the exact moves before submitting the original concurrency token.

**Verification** — Isolated Pest passed 8 assertions for totals, restored assignments, access and missing destinations.

**Follow-up** — No migration required.

**Files**

- [WorkloadRebalance.php](<../backend/app/Infrastructure/Persistence/Eloquent/WorkloadRebalance.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [page.tsx](<../frontend/src/app/(dashboard)/employer/workday/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [BatchDTest.php](<../backend/tests/Feature/BatchDTest.php>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### D04 · Page and filter deferred notification attempts · 2026-12-12

**Goal** — Find a deferred notification by outcome, channel and date beyond the first page and understand recorded failures.

**Git** — a0966de

**Status** — Completed locally

**Changes** — Replace the 30-record cap with 20-row pages. Scope queries to the session and combine outcome, channel and Bangkok scheduled date. Record the last failed attempt independently of successful recovery. The UI ignores superseded requests and explains conditional worker retries.

**Verification** — The first run exposed migration ordering. After moving the column addition after table creation, both Batch D tests passed with 16 assertions, including boundary time, second page, invalid channel and user isolation.

**Follow-up** — Run migrations before workers restart. Earlier failures have no recorded failure time.

**Files**

- [QuietHours.php](<../backend/app/Infrastructure/Notifications/QuietHours.php>)
- [NotificationController.php](<../backend/app/Http/Controllers/Api/NotificationController.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [page.tsx](<../frontend/src/app/(dashboard)/dashboard/notifications/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [BatchDTest.php](<../backend/tests/Feature/BatchDTest.php>)
- [2026_12_12_200000_deferral_failure_time.php](<../backend/database/migrations/2026_12_12_200000_deferral_failure_time.php>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### D05 · Recover private bookmark drafts and detect stale writes · 2026-12-12

**Goal** — Recover private edits after reopening a bookmark without overwriting changes made on another device.

**Git** — 695e7b5

**Status** — Completed locally

**Changes** — Store unfinished text and priority on the private saved listing. Serialize debounced writes per bookmark. Each draft, discard and save checks bookmark ID and revision in the database. A 409 preserves local text for copying before reload. Saving clears the draft, and removing the bookmark or closing the account removes its draft.

**Verification** — Two Pest tests passed with 14 assertions for reload, stale writes, deletion and isolation. All 12 focused browser component tests passed, including revision submission.

**Follow-up** — Migrate and deploy API and client together. PUT needs the version returned by GET. Recovery covers acknowledged writes. Closing a tab inside the 400 ms debounce window can lose the last keystrokes.

**Files**

- [2026_12_12_201000_bookmark_drafts.php](<../backend/database/migrations/2026_12_12_201000_bookmark_drafts.php>)
- [CandidateOrganizer.php](<../backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php>)
- [DiscoveryController.php](<../backend/app/Http/Controllers/Api/DiscoveryController.php>)
- [NextBoardTest.php](<../backend/tests/Feature/NextBoardTest.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [BatchDTest.php](<../backend/tests/Feature/BatchDTest.php>)
- [BookmarkNotes.tsx](<../frontend/src/features/jobs/presentation/components/BookmarkNotes.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [batchD.test.tsx](<../frontend/tests/batchD.test.tsx>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### D06 · Schedule safe retries for closed-account file removal · 2026-12-12

**Goal** — Automatically remove queued resume files after closure, retry storage failures and preserve live references.

**Git** — 60ec5f8

**Status** — Completed locally

**Changes** — Reviewed the pending maintenance runner. Prerequisite ae15f99 isolates the purge command, five-minute non-overlapping schedule, failure table, operation monitoring and contract. Onboarding automation remains unstaged. Lock each purge and check applications, drafts, saved resumes and attachment references where present. Confirm deletion before removing the queue entry. Report removed, failed and remaining counts.

**Verification** — Pest ran four command invocations and passed 10 assertions. A referenced file survived. A simulated storage exception created a tracked failure, a subsequent run removed the file and cleared the failure, and replay was safe.

**Follow-up** — Apply the maintenance migration and run the Laravel scheduler. Retained files remain pending while referenced. Storage was tested with a local fake.

**Files**

- [EloquentCandidateAccountClosure.php](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentCandidateAccountClosure.php>)
- [console.php](<../backend/routes/console.php>)
- [BatchDTest.php](<../backend/tests/Feature/BatchDTest.php>)

### D07 · Unify the candidate application timeline · 2026-12-12

**Goal** — Let candidates review their hiring history in one place without revealing internal notes or employer-only tasks.

**Git** — c37f19b

**Status** — Completed locally

**Changes** — Extend the existing status, interview and offer timeline with candidate-only message timestamps and completed candidate onboarding milestones. Filter the SQL union before pagination and link each group to its detail area. Message bodies, recruiter notes and employer checklist entries stay outside the timeline.

**Verification** — Three Pest cases passed with 62 assertions for visibility, privacy, chronology and filters. 13 Vitest cases passed including link fallbacks. Reused existing activity translations after a duplicate-key warning.

**Follow-up** — Interview events open the candidate schedule. Historical offers without a visible card fall back to the next-step section.

**Files**

- [JobApplicationTimeline.php](<../backend/app/Domain/JobApplications/Repositories/JobApplicationTimeline.php>)
- [EloquentJobApplicationTimeline.php](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationTimeline.php>)
- [GetJobApplicationDetail.php](<../backend/app/Application/JobApplications/UseCases/GetJobApplicationDetail.php>)
- [JobApplicationController.php](<../backend/app/Http/Controllers/Api/JobApplicationController.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [BatchDTest.php](<../backend/tests/Feature/BatchDTest.php>)
- [JobApplicationRepository.ts](<../frontend/src/features/applications/application/ports/JobApplicationRepository.ts>)
- [GetJobApplicationDetail.ts](<../frontend/src/features/applications/application/use-cases/GetJobApplicationDetail.ts>)
- [LaravelJobApplicationRepository.ts](<../frontend/src/features/applications/infrastructure/http/LaravelJobApplicationRepository.ts>)
- [JobApplication.ts](<../frontend/src/features/applications/domain/entities/JobApplication.ts>)
- [JobApplicationTimeline.tsx](<../frontend/src/features/applications/presentation/components/JobApplicationTimeline.tsx>)
- [JobApplicationDetailView.tsx](<../frontend/src/features/applications/presentation/components/JobApplicationDetailView.tsx>)
- [batchD.test.tsx](<../frontend/tests/batchD.test.tsx>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### D08 · Forecast recruiting capacity and open redistribution · 2026-12-12

**Goal** — Flag upcoming workload and leave conflicts for the next 7, 14 or 30 days and offer an owner-approved response.

**Git** — 7c699b2

**Status** — Completed locally

**Changes** — Owner-only 7, 14 and 30-day projections use current active counts, assigned interview minutes, weekly schedules and leave. Reduce daily capacity in proportion to booked time. A risk opens a dated proposal. Recompute the forecast on approval, include the date in the snapshot and check current availability before moving work.

**Verification** — Corrected a missing fixture applicant. The isolated forecast test passed 12 assertions for all horizons, role enforcement, scheduled minutes, leave and proactive moves.

**Follow-up** — These are planning estimates. Open applications stay constant. Missing schedules use eight hours per day. Interviews count on the assigned recruiter’s local start date. Approval reassigns immediately.

**Files**

- [RecruiterForecast.php](<../backend/app/Infrastructure/Persistence/Eloquent/RecruiterForecast.php>)
- [WorkloadRebalance.php](<../backend/app/Infrastructure/Persistence/Eloquent/WorkloadRebalance.php>)
- [RecruiterWorkdayController.php](<../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php>)
- [api.php](<../backend/routes/api.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [BatchDTest.php](<../backend/tests/Feature/BatchDTest.php>)
- [page.tsx](<../frontend/src/app/(dashboard)/employer/workday/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### D09 · Aggregate hiring metrics and paginate in SQL · 2026-12-12

**Goal** — Reduce application data transferred to PHP while keeping detail pages, summaries and CSV totals consistent.

**Git** — c231667

**Status** — Completed locally

**Changes** — Filter the Bangkok cohort and select the requested 20 details in SQL. Join one interview and offer summary per application to avoid inflated counts. Aggregate by source, recruiter and status, then combine those groups into the existing dashboard and CSV contract. First EXPLAIN reported a filesort for ID ordering. Order by submission time then ID and use the listing, creation time and ID index.

**Verification** — Two analytics Pest tests passed with 22 assertions. Ran `docker compose -p dbatchnine -f compose.benchmark.yml run --rm -T benchmark php tests/Benchmarks/Analytics.php` on fresh MySQL. Three comparisons at 10k took 41.81, 28.25, 31.51 ms. At 100k they took 236.71, 239.52, 236.16 ms. Five queries each. Both final EXPLAIN checks selected applications_cohort without filesort. Checked hires, source totals and page length.

**Follow-up** — Migrate before rollout. The synthetic benchmark uses a single listing with no interviews or offers. Use fresh isolated storage to repeat it.

**Files**

- [2026_12_12_202000_analytics_cohort_index.php](<../backend/database/migrations/2026_12_12_202000_analytics_cohort_index.php>)
- [RecruitmentAnalytics.php](<../backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php>)
- [Analytics.php](<../backend/tests/Benchmarks/Analytics.php>)

### D10 · Accelerate cold rankings and coordinate cache misses · 2026-12-13

**Goal** — Keep median cold latency under 150 ms at 10k and 1,000 ms at 100k. Keep warm latency under 50 ms at 100k while preserving ranking and sharing concurrent work.

**Git** — Search for `D10 Accelerate cold rankings and coordinate cache misses`.

**Status** — Completed locally

**Changes** — Use the latest ten eligible listings as fallback candidates. MySQL also retains possible attribute, salary and literal skill matches. Multibyte text stays eligible for the original PHP scoring pass. Recheck eligibility when presenting cached IDs. Use an indexed union of saved and applied listing IDs before loading preference signals. EXPLAIN changed from a full listing scan to primary key lookups for those IDs. A per-fingerprint lock and a second cache check coordinate simultaneous readers. Refresh the catalog generation after committed changes.

**Verification** — A simulated clock shift crossed Bangkok midnight and invalidated the old test. Age the entry directly to test two stale reads on the same catalog day. An intermediate run measured 1037.92 ms cold and 84.92 ms warm at 100k before the history query change. Final MySQL 8 and Redis 7 run used five cold and five warm calls at each scale on isolated synthetic data. Both exhaustive top-ten comparisons, concurrent reader pairs with one ranking query, unique background refreshes, queue workers, closure and moderation checks passed. The PHP test also covers C++, Thai text, old matches, changed preferences and dismissal.

| Listings | Mode | Median ms | p95 ms | Queries | Peak PHP MiB |
| --- | --- | --- | --- | --- | --- |
| 10,000 | Cold | 44.89 | 443.35 | 9 | 34 |
| 10,000 | Warm | 5.25 | 6.90 | 7 | 34 |
| 100,000 | Cold | 394.49 | 448.04 | 9 | 36 |
| 100,000 | Warm | 4.54 | 6.32 | 7 | 36 |

Run `docker compose -p dbatchten -f compose.benchmark.yml run --rm -T benchmark` on fresh isolated services, then `docker compose -p dbatchten -f compose.benchmark.yml down`.

**Follow-up** — Apply the index migration. Use shared Redis for cross-process coordination. Five samples make p95 the slowest observation. This skills-only benchmark uses mostly ASCII text. Broad signals and multilingual catalogs may send many more rows to PHP. These timings do not establish production latency.

**Files**

- [2026_12_12_203000_ranking_candidate_index.php](<../backend/database/migrations/2026_12_12_203000_ranking_candidate_index.php>)
- [JobRecommendations.php](<../backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php>)
- [Recommendations.php](<../backend/tests/Benchmarks/Recommendations.php>)
- [BatchDTest.php](<../backend/tests/Feature/BatchDTest.php>)

## Batch D verification · 2026-12-13

Checked an isolated Git snapshot without unrelated pending edits. The batch changes 46 files, including this log and the checklist. The ten task commits are ordered D01 through D10. The file purge prerequisite sits between D05 and D06. Use `git log --oneline 67f225f..HEAD` and `git show --stat ae15f99` for the sequence and prerequisite files.

- Isolated Compose backend-test ran `vendor/bin/pest --compact` with 189 passed and 4,363 assertions. The optional SQLite scale test was skipped. The two MySQL harnesses ran separately on the working checkout against temporary databases.
- Pint corrected a spacing issue in the forecast and formatted the benchmark. The final dirty pass and formatting check passed.
- Frontend typecheck, ESLint, Next.js production build and OpenAPI regeneration passed with no API type drift. Vitest passed all 739 tests across 58 files. jsdom printed non-fatal network errors.
- Four Chromium tests passed in discovery.spec.ts and organizer.spec.ts against the isolated browser stack. Other browsers and the full E2E suite were not run. Sonar credentials were unavailable.
- Deploy migrations before enabling the updated API and client. Restart workers and run the scheduler. No deployment or remote push was performed.

## Batch E · 2026-12-13

Each task has its own local commit. Git references use the unique subject. Backend tests run on the isolated test profile. The final checks use a clean snapshot.

### E01 · Remember calendar filters · 2026-12-13

**Goal** — Restore the selected event types alongside the existing display mode. Include a reset control.

**Status** — Completed locally

**Changes** — Persist the selected event types as browser preferences, including an empty selection. Validate values when opening the calendar. Reset restores every category. The existing selected event list drives both the calendar and export. Included the previously drafted Batch E backlog.

**Verification** — 14 focused Vitest cases passed. Reopening retained an empty filter, disabled download and recovered via reset even when storage writes threw.

**Follow-up** — Only preference labels are stored, with no event data. Preferences are shared by people using this browser profile.

**Git** — E01 Remember calendar filters

**Files**

- [CandidateCalendar.tsx](<../frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [batchE.test.tsx](<../frontend/tests/batchE.test.tsx>)

### E02 · Clarify deferred notification times · 2026-12-13

**Goal** — Show scheduled, last failed and processed times separately in Bangkok time. Explain how the date filter works.

**Status** — Completed locally

**Changes** — Render scheduled, last failure and terminal timestamps independently with Bangkok time and the active language. Distinguish suppression from processing. Explain that date filtering uses the schedule and processing does not confirm delivery.

**Verification** — 15 focused Vitest cases passed. A retry straddling midnight retained three timestamps and showed the next calendar day at 00:00:01.

**Follow-up** — No migration required.

**Git** — E02 Clarify deferred notification times

**Files**

- [DeferredTimes.tsx](<../frontend/src/features/notifications/presentation/DeferredTimes.tsx>)
- [page.tsx](<../frontend/src/app/(dashboard)/dashboard/notifications/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [batchE.test.tsx](<../frontend/tests/batchE.test.tsx>)

### E03 · Localize application timelines · 2026-12-13

**Goal** — Use the active English or Thai language for event descriptions, filters, pagination and timestamps.

**Status** — Completed locally

**Changes** — Translate the 24 event labels, activity choices, date captions, navigation and empty state. Format dates in the active language in Bangkok time. Preserve the existing detail component state and reuse pending translations limited to this view.

**Verification** — 16 focused Vitest tests passed. Switching to Thai on page two kept the page and rendered 01:30 in Bangkok without calling the page handler.

**Follow-up** — No migration required.

**Git** — E03 Localize application timelines

**Files**

- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [JobApplicationTimeline.tsx](<../frontend/src/features/applications/presentation/components/JobApplicationTimeline.tsx>)
- [batchE.test.tsx](<../frontend/tests/batchE.test.tsx>)

### E04 · Make analytics listings searchable · 2026-12-13

**Goal** — Replace the full workspace listing array on every report with a searchable, paginated selector.

**Status** — Completed locally

**Changes** — Replace the full title list with a 15-item workspace lookup. Search waits 300 ms and cancels obsolete requests. Match literal search text, distinguish duplicate titles by ID and keep the selected title in report results. Pagination and CSV retain the listing ID.

**Verification** — The first working-tree test passed 9 assertions. A scratch copy with mixed routes exposed a dependency on an unrelated campaign controller. Rebuilt the snapshot from the scoped Git tree. All three analytics cases passed with 31 assertions.

**Follow-up** — The report listings field now contains only the selected listing. Deploy the client and API together.

**Git** — E04 Make analytics listings searchable

**Files**

- [RecruitmentAnalytics.php](<../backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php>)
- [RecruiterWorkdayController.php](<../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php>)
- [api.php](<../backend/routes/api.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [BatchETest.php](<../backend/tests/Feature/BatchETest.php>)
- [page.tsx](<../frontend/src/app/(dashboard)/employer/analytics/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### E05 · Open the exact timeline event · 2026-12-13

**Goal** — Link interview and offer events to the corresponding record, including older offers where available.

**Status** — Completed locally

**Changes** — Persist the exact interview ID on creation, edits, proposals and cancellation. Use the existing offer row key for historical terms. Candidate buttons expand a read-only detail with time, status and location or terms. The server scopes each lookup to the application and signed-in applicant, omits private notes and returns 404 for missing or unauthorized records.

**Verification** — Corrected missing fixture imports. Four isolated Pest cases passed with 72 assertions, including two interviews, two offers, deletion and a different candidate. 17 Vitest tests passed, including a removed-record fallback.

**Follow-up** — Run the timeline migration. Legacy interview events lack reliable IDs and show the unavailable fallback. Interview details show the linked record in its current state.

**Git** — E05 Open the exact timeline event

**Files**

- [2026_12_12_210000_timeline_interview_reference.php](<../backend/database/migrations/2026_12_12_210000_timeline_interview_reference.php>)
- [EloquentJobApplicationTimeline.php](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationTimeline.php>)
- [EloquentInterviewRepository.php](<../backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewRepository.php>)
- [CandidateOrganizer.php](<../backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php>)
- [DiscoveryController.php](<../backend/app/Http/Controllers/Api/DiscoveryController.php>)
- [api.php](<../backend/routes/api.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [BatchETest.php](<../backend/tests/Feature/BatchETest.php>)
- [JobApplicationDetailView.tsx](<../frontend/src/features/applications/presentation/components/JobApplicationDetailView.tsx>)
- [JobApplicationTimeline.tsx](<../frontend/src/features/applications/presentation/components/JobApplicationTimeline.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [batchE.test.tsx](<../frontend/tests/batchE.test.tsx>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### E06 · Resolve competing bookmark edits · 2026-12-13

**Goal** — Show local and server versions side by side after a conflict. Allow keeping either version or editing a merged note.

**Status** — Completed locally

**Changes** — Track conflicts per bookmark. Stop automatic writes to that row while comparing local text and priority with the latest remote draft or note. Keep either version or combine in the editable field. Revalidate the version on adoption and enforce the note length before saving.

**Verification** — 18 focused Vitest cases passed. Simulated two consecutive 409 responses, checked that the merge used the second version, accepted a newer server copy and preserved a separate draft.

**Follow-up** — Uses the existing optimistic concurrency API. An unavailable server copy does not silently discard local text.

**Git** — E06 Resolve competing bookmark edits

**Files**

- [BookmarkNotes.tsx](<../frontend/src/features/jobs/presentation/components/BookmarkNotes.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [batchE.test.tsx](<../frontend/tests/batchE.test.tsx>)

### E07 · Expand cross-browser workflow tests · 2026-12-13

**Goal** — Extend Firefox and WebKit coverage beyond the continuous hiring journey. Exercise calendar export, draft recovery, notification filters and analytics downloads alongside Chromium.

**Status** — Completed locally

**Changes** — Added separate candidate and employer accounts per engine, closed listings and deterministic history. Verify ICS contents, a recovered private draft, combined channel, date and outcome filters, and a listing-specific CSV. Extended the browser selection from prerequisite 0cbd359. Existing CI keeps traces and the project-labelled report.

**Verification** — Isolated Compose and local Playwright. The first run passed analytics only in Chromium and Firefox. Scoped the empty-state assertion to its panel and waited for login readiness after WebKit cleared the email during hydration. Both tests passed on Chromium and Firefox and both passed on the WebKit rerun.

**Follow-up** — Selected journeys only. CI itself was not run here.

**Git** — E07 Expand cross-browser workflow tests

**Files**

- [playwright.config.ts](<../frontend/playwright.config.ts>)
- [BrowserTestSeeder.php](<../backend/database/seeders/BrowserTestSeeder.php>)
- [candidate-workflows.spec.ts](<../frontend/e2e/candidate-workflows.spec.ts>)

### E08 · Benchmark realistic hiring analytics · 2026-12-13

**Goal** — Extend the single-listing benchmark with multiple workspaces, listings, sources, recruiters, interviews and offers.

**Status** — Completed locally

**Changes** — Two employers, four listings, four recruiters, two sources, five stages, completed interviews and accepted/declined offers. Check totals, breakdowns, empty prior period, page two, final page and filtered listing/source. Save the JSON lines and run `node frontend/scripts/check-analytics.mjs <log>` with Node 24 to verify the production exporter. Aggregate first, skip empty pages and join names after selecting page IDs unless filtering on the recruiter.

**Verification** — Isolated `docker compose -p ebatch8b -f compose.benchmark.yml run --rm -T benchmark php tests/Benchmarks/Analytics.php` and CSV checks passed for both workspaces at both sizes. Three Pest tests passed (31 assertions). E07 also passed all six in one fresh browser run.

| Applications | Workspace | Baseline median / p95 ms | Final median / p95 ms | Queries before → after | Peak PHP MiB |
|---|---|---|---|---|---|
| 10,000 | A | 75.45 / 100.70 | 46.83 / 64.74 | 4 → 3 | 34 |
| 10,000 | B | 75.47 / 86.78 | 58.67 / 69.54 | 4 → 3 | 34 |
| 100,000 | A | 883.82 / 1371.22 | 520.60 / 631.21 | 4 → 3 | 34 |
| 100,000 | B | 807.14 / 1007.46 | 509.34 / 639.20 | 4 → 3 | 34 |

MySQL EXPLAIN shows the 100k detail page now uses applications_cohort instead of the listing/applicant unique index. At 10k it walks the creation time index. Names use primary keys. Summary still groups offers and interviews using their application and reminder indexes. Full plans are emitted per run.

**Follow-up** — Ten serial calls per cell, p95 is the maximum. Synthetic single-day distribution with an empty prior period. The benchmark requires a fresh isolated database. No migration.

**Git** — E08 Benchmark realistic hiring analytics

**Files**

- [Analytics.php](<../backend/tests/Benchmarks/Analytics.php>)
- [check-analytics.mjs](<../frontend/scripts/check-analytics.mjs>)
- [RecruitmentAnalytics.php](<../backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php>)

### E09 · Schedule future recruiter reassignments · 2026-12-13

**Goal** — Give owners an explicit choice between moving work immediately and scheduling it for a forecast date.

**Status** — Completed locally

**Changes** — Owner-only schedule, review and cancel endpoints and Workday controls. Forecast previews still allow immediate action. Store the approved source IDs, targets, exclusions and date. Reject stale tokens and overlapping pending moves. Execute at 09:00 Bangkok under a transaction and row locks. Check account, current permissions, availability, capacity and the exact move set before applying. Preserve terminal outcomes against each group of moves, with existing assignment audit records on success. Added migration, OpenAPI and generated types.

**Verification** — D and E Pest tests passed (16 tests, 170 assertions), including cancellation, duplicate attempts, capacity, changes to leave, existing assignments and access, successful replay protection and revoked owners. Six Batch E Vitest tests passed including schedule and cancel. Typecheck passed.

**Follow-up** — Run the migration and keep Laravel schedule:run active every minute for applications:run-reassignments. A change to any move skips the group to avoid partial capacity conflicts. Missed dates expire. Tested with a simulated clock, not a live scheduled run.

**Git** — E09 Schedule future recruiter reassignments

**Files**

- [WorkloadRebalance.php](<../backend/app/Infrastructure/Persistence/Eloquent/WorkloadRebalance.php>)
- [ScheduledReassignments.php](<../backend/app/Infrastructure/Persistence/Eloquent/ScheduledReassignments.php>)
- [api.php](<../backend/routes/api.php>)
- [RecruiterWorkdayController.php](<../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php>)
- [openapi.json](<../backend/resources/openapi.json>)
- [console.php](<../backend/routes/console.php>)
- [2026_12_13_230000_create_reassignment_plans.php](<../backend/database/migrations/2026_12_13_230000_create_reassignment_plans.php>)
- [BatchETest.php](<../backend/tests/Feature/BatchETest.php>)
- [page.tsx](<../frontend/src/app/(dashboard)/employer/workday/page.tsx>)
- [jobSearchMessages.ts](<../frontend/src/infrastructure/localization/jobSearchMessages.ts>)
- [Rebalance.tsx](<../frontend/src/features/employer/presentation/Rebalance.tsx>)
- [batchE.test.tsx](<../frontend/tests/batchE.test.tsx>)
- [openapi.ts](<../frontend/src/infrastructure/http/generated/openapi.ts>)

### E10 · Scale multilingual recommendations · 2026-12-14

**Goal** — Benchmark Thai, English and mixed-language listings with broad and narrow candidate preferences. Optimize candidate selection where the current multibyte fallback passes too many rows to PHP.

**Status** — Completed locally

**Changes** — Score the 96 newest eligible rows first. Stop only after ten maximum scores because later rows cannot win a tie. Otherwise include the newest ten and all potential positive matches. MySQL checks necessary Thai or ASCII substrings before PHP verifies the full literal, including Unicode folds. Unsupported terms retain the exhaustive path. Added a case-folding, punctuation and tie regression and an isolated multilingual benchmark.

**Verification** — Run `docker compose -p ebatch10b -f compose.benchmark.yml run --rm -T benchmark php tests/Benchmarks/Multilingual.php` in a fresh project. Corrected the Redis readiness counter type after an initial timeout. For all twelve cases the full scan of tied publication dates matched ordered IDs, scores and reasons. Each synchronized pair produced one Redis ranking write. Five forced refreshes and five cached calls per cell. Numbers are milliseconds unless marked. The p95 is the largest sample. D10 requires cold medians below 150 ms at 10k and 1,000 ms at 100k, and warm medians below 50 ms at 100k. All warm results also passed 50 ms at 10k.

| Listings | Skill | Cold median / p95 | Cached median / p95 | Peak PHP MiB cold / cached | Queries cold / cached | Concurrent pair | Targets |
|---|---|---|---|---|---|---|---|
| 10000 | thai-wide | 38.28 / 118.18 | 5.90 / 7.63 | 33.0 / 32.9 | 8 / 7 | 247.08/474.59 | Pass |
| 10000 | thai-rare | 45.64 / 52.07 | 4.57 / 7.39 | 33.3 / 33.3 | 9 / 7 | 484/272.69 | Pass |
| 10000 | english-wide | 35.21 / 38.84 | 4.85 / 5.64 | 33.5 / 33.4 | 8 / 7 | 477.87/254.44 | Pass |
| 10000 | english-rare | 47.94 / 48.86 | 4.79 / 5.54 | 33.6 / 33.6 | 9 / 7 | 269.57/478.41 | Pass |
| 10000 | mixed-wide | 29.15 / 29.95 | 4.18 / 5.81 | 33.8 / 33.7 | 8 / 7 | 474.6/248.51 | Pass |
| 10000 | mixed-rare | 43.71 / 45.58 | 4.28 / 6.35 | 33.9 / 33.9 | 9 / 7 | 261.64/472.01 | Pass |
| 100000 | thai-wide | 230.88 / 247.49 | 5.21 / 5.92 | 34.1 / 34.0 | 8 / 7 | 476.14/482.26 | Pass |
| 100000 | thai-rare | 388.10 / 441.30 | 6.80 / 8.24 | 34.2 / 34.2 | 9 / 7 | 616.83/729.95 | Pass |
| 100000 | english-wide | 233.38 / 259.27 | 4.91 / 5.81 | 34.4 / 34.3 | 8 / 7 | 468.39/455.6 | Pass |
| 100000 | english-rare | 422.21 / 450.63 | 4.93 / 5.83 | 34.5 / 34.5 | 9 / 7 | 633.33/717.57 | Pass |
| 100000 | mixed-wide | 232.64 / 276.17 | 6.96 / 8.09 | 34.7 / 34.6 | 8 / 7 | 546.21/752.74 | Pass |
| 100000 | mixed-rare | 427.80 / 471.11 | 8.91 / 11.02 | 34.8 / 34.8 | 9 / 7 | 628.9/740.56 | Pass |

Batch E final verification on isolated Git snapshots. Initial Pest run had one opt-in scale test disabled. With BENCHMARK_RECOMMENDATIONS=1 all 200 passed (4,498 assertions), including architecture checks. Pint passed. OpenAPI regeneration matched, ESLint and typecheck passed, production build generated 34 pages. Vitest passed 747 tests in 59 files with three jsdom XHR AggregateError messages. The two selected Playwright journeys passed on all three engines.

**Follow-up** — Synthetic skills-only workloads. Other combinations can require a larger scan. Concurrent timings include cold application setup inside each service call. Local checks only, no deployment or full browser suite.

**Git** — E10 Scale multilingual recommendations

**Files**

- [JobRecommendations.php](<../backend/app/Infrastructure/Persistence/Eloquent/JobRecommendations.php>)
- [Multilingual.php](<../backend/tests/Benchmarks/Multilingual.php>)
- [BatchETest.php](<../backend/tests/Feature/BatchETest.php>)

### 2026-12-14 · Organize outstanding JobBoard changes by scope

**Status** — Completed locally

**Goal** — Make 83 modified and 48 untracked files individually reviewable by feature.

**Changes** — Split the existing work into 30 commits following f960aac. Shared routes, bindings and pages were staged in parts. The contract and generated types travel together. Tests spanning multiple features have separate commits.

**Files** — See the index below for the changes under [backend](../backend/), [frontend](../frontend/), [scripts](../scripts/), [CI](../.github/workflows/ci.yml) and the root Docker and documentation files. Use `git show --stat <commit>` for the paths in each scope.

**Verification** — The Git tree at 0ba271b matched the original working snapshot 7eec53cb388b7f56766a08bca6ab944b3adde39b. Git whitespace checks, frontend typecheck, ESLint and OpenAPI regeneration passed. Earlier coverage runs on this working tree recorded 220 Pest tests passed with one skipped and 798 Vitest tests passed. Frontend branch coverage was 78.77%, below 80%. Intermediate commits were not tested independently.

**Follow-up** — Resolve the branch coverage shortfall and verify SonarQube on the new revision. No push, deployment or browser suite was run for this history cleanup.

**Git** — Commits in dependency order

| Commit | Scope |
| --- | --- |
| `d710acd` | api: align the JobBoard OpenAPI contract and generated client types |
| `f5a4761` | fix(search): match bilingual terms across listing and employer fields |
| `7755992` | test(search): verify salary floors in saved searches and alert links |
| `ae82e78` | fix(applications): recheck applicant eligibility under lock |
| `da6bc95` | feat(listings): save and reuse workspace job templates |
| `146aff3` | feat(listings): start recruiting rounds and show prior hiring results |
| `17926a6` | feat(analytics): track campaign visits and application sources |
| `0a9edd8` | feat(team): filter recruiting activity and distinguish offer decisions |
| `80229a3` | feat(applicants): support bulk stage changes and recruiter assignments |
| `1ffc105` | feat(interviews): enforce recruiter availability and propose alternative times |
| `5b16a77` | feat(onboarding): schedule monitored reminders and flag upcoming tasks |
| `29cdc22` | feat(operations): monitor scans and retry individual maintenance failures |
| `8980cc9` | feat(retention): preview and remove eligible application resumes |
| `3143c54` | feat(moderation): assign triage cases and show change history |
| `d032c7c` | feat(resumes): show scan status and restrict unavailable files |
| `b587521` | feat(messages): reuse recruiter templates and identify the recipient |
| `15f3fef` | feat(messages): scan PDF attachments and include them in account cleanup |
| `428a437` | feat(candidates): surface pending actions and link to interview details |
| `3129858` | fix(applications): focus feedback and improve mobile draft recovery |
| `738373a` | i18n: add Thai labels for recruiting and operations workflows |
| `da27642` | test(api): cover recruiting, reporting and account lifecycle workflows |
| `1fdb83b` | test(api): exercise moderation, scheduling and file processing workflows |
| `12599d0` | test(frontend): cover candidate, recruiter and admin interactions |
| `7ebc0f8` | test(e2e): verify the template to candidate export journey |
| `e3f2b08` | test(e2e): stabilize hiring, interview and offer journeys |
| `401ec4d` | test(visual): refresh the jobseeker desktop baseline |
| `3755644` | build(staging): prepare release images and verify queue processing |
| `2e5a850` | test(staging): rehearse recovery with isolated services |
| `e760488` | ci(staging): deploy and smoke test verified releases |
| `0ba271b` | docs: describe API and dashboard workflow changes |

## Batch F · 2026-12-14

### 2026-12-14 · F01 · Account-specific calendar preferences

**Status** — Completed locally

**Goal** — Keep the view and event types separate when people share a browser.

**Changes** — Key calendar preferences by account ID and remount the calendar on account change. Ignore the old shared keys.

**Files** — [CandidateCalendar.tsx](<../frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — The two-account regression and calendar export journeys passed.

**Follow-up** — Preferences stay on this browser.

**Git** — Local working changes following 326ac2a.

### 2026-12-14 · F02 · Bookmark draft recovery

**Status** — Completed locally

**Goal** — Protect the last edit when navigating during autosave.

**Changes** — Flush pending edits on navigation or page hiding. Keep unsent text in account-scoped session storage and compare revisions before restoring a competing copy.

**Files** — [BookmarkNotes.tsx](<../frontend/src/features/jobs/presentation/components/BookmarkNotes.tsx>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — Tests cover the 400 ms debounce, offline recovery, conflict handling and unavailable storage.

**Follow-up** — Closing the tab can lose an unacknowledged edit if the network request fails.

**Git** — Local working changes following 326ac2a.

### 2026-12-14 · F03 · Offer reminders

**Status** — Completed locally

**Goal** — Notify candidates once at each relevant deadline.

**Changes** — Extend jobs:deadline-reminders with a one-hour window. Keep original 24-hour delivery keys, recheck preferences, quiet hours and deadline validity, and distinguish approved extensions.

**Files** — [DeadlineReminders.php](<../backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — Pest covered duplicate runs, disabled channels, quiet hours, delayed notices, expiry and revocation.

**Follow-up** — The existing five-minute scheduler must be active. Late runs send only the current window.

**Git** — Local working changes following 326ac2a.

### 2026-12-14 · F04 · Compare pending offers

**Status** — Completed locally

**Goal** — Help candidates review active offers side by side.

**Changes** — Let the signed-in candidate select up to three offers. Show listing pay and work mode separately from original terms, display Bangkok deadlines and highlight differing rows.

**Files** — [CandidatePlanning.tsx](<../frontend/src/features/applications/presentation/components/CandidatePlanning.tsx>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — Pest verified ownership. Vitest exercised the selection limit, missing values and retry.

**Follow-up** — Benefits are extracted from labelled lines. Free-form terms remain visible.

**Git** — Local working changes following 326ac2a.

### 2026-12-14 · F05 · Offer extension requests

**Status** — Completed locally

**Goal** — Allow additional decision time without an unapproved deadline change.

**Changes** — Allow one request of 1–14 days and one owner decision per pending dated offer. Lock the record, record the timeline event and recalculate reminder eligibility.

**Files** — [CandidatePlanningController.php](<../backend/app/Http/Controllers/Api/CandidatePlanningController.php>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — Tests covered approval, decline, unauthorized users, replay, expiry and rescheduled reminders.

**Follow-up** — Apply the candidate planning migration before serving requests.

**Git** — Local working changes following 326ac2a.

### 2026-12-14 · F06 · Weekly application goals

**Status** — Completed locally

**Goal** — Measure personal progress over four weeks.

**Changes** — Store a weekly application target and optional Monday 09:00 Bangkok in-app summary. Count submissions, scheduled interviews excluding cancellations, and offers by week.

**Files** — [CandidateProgress.php](<../backend/app/Infrastructure/Persistence/Eloquent/CandidateProgress.php>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — Tests covered isolation, recurring delivery deduplication, goal editing and persistence.

**Follow-up** — The schedule runs on Bangkok time. Account closure clears goals.

**Git** — Local working changes following 326ac2a.

### 2026-12-14 · F07 · Recover skipped reassignment plans

**Status** — Completed locally

**Goal** — Identify changed assignments without partially applying stale moves.

**Changes** — Store conflicting application IDs and reasons. Reuse original exclusions to preview a fresh date, then schedule through the existing confirmation flow. Retain the original plan.

**Files** — [ScheduledReassignments.php](<../backend/app/Infrastructure/Persistence/Eloquent/ScheduledReassignments.php>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — Batch E verified the changed application ID. Batch F verified the preview request and restored exclusions.

**Follow-up** — Older skipped records have no captured reason. A fresh preview can include other eligible work.

**Git** — Local working changes following 326ac2a.

### 2026-12-14 · F08 · Consented talent pool

**Status** — Completed locally

**Goal** — Let recruiters follow up with candidates who opt in.

**Changes** — One membership per employer and candidate. Filter submitted skills, experience, name and tags. Save private notes and invite once per eligible job. Withdrawal, expiry and account closure remove membership data.

**Files** — [TalentPoolController.php](<../backend/app/Http/Controllers/Api/TalentPoolController.php>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — Pest covered workspace isolation, expiry, withdrawal and duplicate invitations. Browser tests exercised joining and leaving.

**Follow-up** — Membership lasts 90 days with hourly cleanup. Invitations use in-app notifications.

**Git** — Local working changes following 326ac2a.

### 2026-12-14 · F09 · Combined recommendation benchmark

**Status** — Completed locally

**Goal** — Measure ranking correctness and latency with multiple simultaneous signals.

**Changes** — Combine skills, location, salary overlap and work mode. Probe the newest structured matches before falling back to normal ranking. Return early only for ten exact maximum scores.

**Files** — [Multilingual.php](<../backend/tests/Benchmarks/Multilingual.php>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — All six MySQL/Redis cases matched the exhaustive top ten, scores and reasons. Each pair of cold readers produced one ranking write after invalidation.

**Follow-up** — Synthetic tied publication times. Five samples per mode make p95 the maximum.

**Git** — Local working changes following 326ac2a.

### 2026-12-14 · F10 · Cross-browser release verification

**Status** — Completed locally

**Goal** — Check the integrated changes and report outstanding release risks.

**Changes** — Add FULL_BROWSER_SUITE=1, fresh fixtures per engine and the goal and talent consent journey. Wait for auth form readiness and completed sign-out. Enable WAL after E2E migrations. Refresh six reviewed Chromium role baselines.

**Files** — [test-e2e.sh](<../scripts/test-e2e.sh>). Shared [Pest checks](../backend/tests/Feature/BatchFTest.php), [Vitest checks](../frontend/tests/batchF.test.tsx) and [API schema](../backend/resources/openapi.json) are verified together.

**Verification** — See the Batch F release verification section below.

**Follow-up** — No remote staging deployment or push. The hosted PR describes an earlier revision.

**Git** — Local working changes following 326ac2a.

### Batch F release verification

Run `docker compose -p <fresh-project> -f compose.benchmark.yml run --rm -T benchmark php tests/Benchmarks/Multilingual.php combined` on an empty isolated project. Timings are milliseconds. Memory is peak PHP MiB. The final column is the duration of each concurrent request after invalidation.

| Jobs | Case | Cold median / p95 | Cached median / p95 | Cold / cached MiB | Queries cold / cached | Pair |
| --- | --- | --- | --- | --- | --- | --- |
| 10000 | thai-rare | 130.40 / 149.64 | 9.59 / 10.44 | 34.8 / 33.0 | 10 / 7 | 101.56/277.83 |
| 10000 | english-wide | 41.73 / 49.73 | 7.72 / 8.70 | 33.5 / 33.3 | 9 / 7 | 74.68/281.03 |
| 10000 | mixed-wide | 34.08 / 46.54 | 4.57 / 5.44 | 33.6 / 33.5 | 9 / 7 | 48.45/270.74 |
| 100000 | thai-rare | 940.20 / 972.82 | 10.51 / 27.28 | 49.9 / 33.6 | 10 / 7 | 775.78/741.89 |
| 100000 | english-wide | 360.45 / 407.44 | 7.21 / 9.01 | 34.0 / 33.8 | 9 / 7 | 521.89/299.9 |
| 100000 | mixed-wide | 329.74 / 395.59 | 4.33 / 5.63 | 34.1 / 33.9 | 9 / 7 | 523.86/359.68 |

Both [candidate planning](../backend/database/migrations/2026_12_14_000002_candidate_planning.php) and [recruiting recovery](../backend/database/migrations/2026_12_14_000003_recruiting_recovery.php) rolled back and reapplied on isolated MySQL. Run the Laravel scheduler and queue worker after migration.

**Release decision** — Hold production promotion. The local functional checks passed across runs. The remote PR still has a failing security gate on 61d6300 and has not evaluated this checkout.

| Check | Evidence from 14 December 2026 |
| --- | --- |
| Laravel | 227 passed with 4,939 assertions, including the scale test on isolated SQLite. PCOV covered 6,878 of 7,189 statements (95.67%). Pint passed. |
| Frontend | Vitest passed 822 tests in 61 files with four workers. Line coverage 87.73%, branch coverage 80.12%. Two admin tests timed out in an earlier concurrent run. Four jsdom XHR errors were still printed. Typecheck, lint, API type regeneration and production build passed. |
| Playwright | 55 Chromium cases including six visual checks, 49 Firefox cases and 49 WebKit cases passed across runs. Three staging-only instances skipped. The full runs and targeted reruns used isolated databases. No single uninterrupted run at the final revision was performed. |
| Browser fixes | Reviewed differences in candidate tools, recruitment analytics and seeded user counts before refreshing the six baselines. The new goal and consent journey passed in all three engines. WebKit reruns passed after waiting for login and registration readiness, waiting for logout to finish, and enabling SQLite WAL after E2E seeding. |
| SonarQube | A fresh local server reported 89.7% combined coverage, 1.4% duplication, maintainability A, reliability C and security D. The second scan passed relative to the first Batch F scan with zero new violations and 0% new duplication. It does not compare all of Batch F against the parent commit. There were 11 open bugs and 16 vulnerability findings overall, none on files changed by this batch. |
| Reproduction | Run `FULL_BROWSER_SUITE=1 bash scripts/test-e2e.sh` and `npm run test:coverage -- --maxWorkers=4` from the root and frontend directory respectively. The verification machine retains logs and the Sonar results under `output/batch-f/`. |

**Remaining checks** — Review the open security findings, investigate the jsdom network errors, and verify the intended release revision in hosted CI and staging. No development database was migrated.

## Batch G · 2026-12-14

[Task and commit index](NEXT_TASKS.md#batch-g--2026-12-14). Batch F ends at 9432bcb.

### 2026-12-14 · G02 · fix(forms): declare submit and navigation button behavior

**Status** — Completed

**Goal** — Resolve eleven implicit form actions.

**Changes** — Preserve submit behavior and mark pagination and drill-down actions as buttons.

**Files** — [page.tsx](../frontend/src/app/(dashboard)/admin/moderation-triage/page.tsx), [page.tsx](../frontend/src/app/(dashboard)/employer/analytics/page.tsx), [page.tsx](../frontend/src/app/(dashboard)/employer/jobs/templates/page.tsx), [page.tsx](../frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx), [BulkApplicantStage.tsx](../frontend/src/features/applications/presentation/components/BulkApplicantStage.tsx), [RecruitingMessageTemplates.tsx](../frontend/src/features/applications/presentation/components/RecruitingMessageTemplates.tsx), [RecruitingActivity.tsx](../frontend/src/features/employer/presentation/components/RecruitingActivity.tsx), [RecruitingRounds.tsx](../frontend/src/features/employer/presentation/components/RecruitingRounds.tsx), [RecruiterAvailabilityEditor.tsx](../frontend/src/features/interviews/presentation/components/RecruiterAvailabilityEditor.tsx), [formActions.test.ts](../frontend/tests/formActions.test.ts)

**Verification** — Vitest formActions failed on all nine files before the fix and passed on all nine afterward.

**Limitations** — Full release checks are recorded under G10.

**Commit** — Search history for G02 on jobboard/indexed-backlog.

### 2026-12-14 · G04 · feat(i18n): translate candidate planning and talent workflows

**Status** — Completed

**Goal** — Support Thai and English for the new forms and notifications.

**Changes** — Use the language provider for labels, validation feedback, Bangkok dates and conflicts. Translate summaries, invitations and the one-hour reminder using the recipient locale.

**Files** — [GoalSummary.php](../backend/app/Notifications/GoalSummary.php), [TalentInvitation.php](../backend/app/Notifications/TalentInvitation.php), [th.json](../backend/lang/th.json), [CandidatePlanning.tsx](../frontend/src/features/applications/presentation/components/CandidatePlanning.tsx), [TalentPool.tsx](../frontend/src/features/applications/presentation/components/TalentPool.tsx), [Rebalance.tsx](../frontend/src/features/employer/presentation/Rebalance.tsx), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [planningLanguage.test.ts](../frontend/tests/planningLanguage.test.ts)

**Verification** — Vitest passed 23 planning and localization cases.

**Limitations** — Full release checks are recorded under G10.

**Commit** — Search history for G04 on jobboard/indexed-backlog.

### 2026-12-14 · G01 · fix(auth): use SHA-256 email identifiers and separate Thai security copy

**Status** — Completed

**Goal** — Resolve the two SHA-1 findings and classify fourteen translation labels.

**Changes** — Both sides now enforce 64 hex digits inside the signed verification URL. The flagged Thai UI strings contained no credentials and live in a JSON locale resource.

**Files** — [LaravelEmailVerification.php](../backend/app/Infrastructure/Auth/LaravelEmailVerification.php), [VerifyAccountEmail.php](../backend/app/Notifications/VerifyAccountEmail.php), [openapi.json](../backend/resources/openapi.json), [api.php](../backend/routes/api.php), [AccountSecurityApiTest.php](../backend/tests/Feature/AccountSecurityApiTest.php), [LaravelAuthRepository.ts](../frontend/src/features/auth/infrastructure/http/LaravelAuthRepository.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [accountJourneys.test.tsx](../frontend/tests/accountJourneys.test.tsx), [accountSecurity.th.json](../frontend/src/infrastructure/localization/accountSecurity.th.json)

**Verification** — Before the change both updated verification tests failed. Afterward 17 Vitest and 12 isolated Pest cases passed. Regenerated API types.

**Limitations** — Previously issued verification links require a resend. No scanner rules or exclusions changed.

**Commit** — Search history for G01 on jobboard/indexed-backlog.

### 2026-12-14 · G03 · test(dashboard): cover analytics and isolate jsdom requests

**Status** — Completed

**Goal** — Remove network leakage, stabilize admin runs and increase coverage.

**Changes** — Traced three recent-view writes and a preference read. Mocked both at the HTTP boundary. Limited Vitest concurrency to four and exercised analytics, pagination, retry, CSV and date validation.

**Files** — [dashboardJourneys.test.tsx](../frontend/tests/dashboardJourneys.test.tsx), [recruitingBacklog.test.tsx](../frontend/tests/recruitingBacklog.test.tsx), [vitest.config.mts](../frontend/vitest.config.mts), [analyticsDrill.test.tsx](../frontend/tests/analyticsDrill.test.tsx)

**Verification** — 834 tests passed without jsdom errors. Branches rose from 80.12% to 81.50%, lines from 87.73% to 89.27%.

**Limitations** — Resolved in the follow-up coverage entry below.

**Commit** — Search history for G03 on jobboard/indexed-backlog.

### 2026-12-14 · G05 · feat(privacy): manage talent consents and include them in exports

**Status** — Completed

**Goal** — Manage consent for all employers in one place.

**Changes** — Add consent dates with a 90-day fallback for existing memberships, renewal, withdrawal and export without private notes.

**Files** — [CandidateDataExportController.php](../backend/app/Http/Controllers/Api/CandidateDataExportController.php), [TalentPoolController.php](../backend/app/Http/Controllers/Api/TalentPoolController.php), [openapi.json](../backend/resources/openapi.json), [api.php](../backend/routes/api.php), [page.tsx](../frontend/src/app/(dashboard)/jobseeker/applications/page.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [TalentConsents.php](../backend/app/Infrastructure/Persistence/Eloquent/TalentConsents.php), [2026_12_14_000004_consent_dates.php](../backend/database/migrations/2026_12_14_000004_consent_dates.php), [TalentConsentTest.php](../backend/tests/Feature/TalentConsentTest.php), [ConsentDashboard.tsx](../frontend/src/features/applications/presentation/components/ConsentDashboard.tsx), [consents.test.tsx](../frontend/tests/consents.test.tsx)

**Verification** — Pint, regenerated types, isolated Pest with 10 assertions and Vitest passed.

**Limitations** — Full release checks are recorded under G10.

**Commit** — Search history for G05 on jobboard/indexed-backlog.

### 2026-12-14 · G06 · feat(offers): compare personal fit with account-specific weights

**Status** — Completed

**Goal** — Compare four factors on a common scale.

**Changes** — Candidates rate each factor themselves. Show weighted points and percentage. Store only weights locally per account, with an in-memory fallback.

**Files** — [CandidatePlanning.tsx](../frontend/src/features/applications/presentation/components/CandidatePlanning.tsx), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [OfferScoring.tsx](../frontend/src/features/applications/presentation/components/OfferScoring.tsx), [offerScoring.test.tsx](../frontend/tests/offerScoring.test.tsx)

**Verification** — 24 Vitest cases passed. Typecheck identified unrelated G03 test parameter types.

**Limitations** — Browser-specific weights do not sync across devices.

**Commit** — Search history for G06 on jobboard/indexed-backlog.

### 2026-12-14 · G07 · feat(talent): track invitation responses and applications

**Status** — Completed

**Goal** — Provide candidate decisions and conversion without duplicate notifications.

**Changes** — Scope decisions to the active membership and workspace, recheck jobs and expiry, lock final decisions and count actual subsequent applications.

**Files** — [TalentPoolController.php](../backend/app/Http/Controllers/Api/TalentPoolController.php), [openapi.json](../backend/resources/openapi.json), [api.php](../backend/routes/api.php), [page.tsx](../frontend/src/app/(dashboard)/employer/workday/page.tsx), [page.tsx](../frontend/src/app/(dashboard)/jobseeker/applications/page.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php), [2026_12_14_000005_invitation_lifecycle.php](../backend/database/migrations/2026_12_14_000005_invitation_lifecycle.php), [InvitationLifecycleTest.php](../backend/tests/Feature/InvitationLifecycleTest.php), [Invitations.tsx](../frontend/src/features/applications/presentation/components/Invitations.tsx), [invitations.test.tsx](../frontend/tests/invitations.test.tsx)

**Verification** — Pint, OpenAPI generation, 7 Pest cases with 77 assertions and 4 Vitest cases passed.

**Limitations** — Invites expire after 14 days or on job closure. Legacy invitations lack timestamps and start expired. Metrics cover active memberships only.

**Commit** — Search history for G07 on jobboard/indexed-backlog.

### 2026-12-14 · G08 · feat(interviews): reuse scorecards and preserve review revisions

**Status** — Completed

**Goal** — Reuse position rubrics and aggregate current ratings.

**Changes** — Expose up to 100 workspace rubric versions, average the current criteria, retain superseded answers and reasons and prevent caching.

**Files** — [InterviewScorecardController.php](../backend/app/Http/Controllers/Api/InterviewScorecardController.php), [EloquentInterviewScorecards.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewScorecards.php), [openapi.json](../backend/resources/openapi.json), [InterviewScorecard.tsx](../frontend/src/features/interviews/presentation/components/InterviewScorecard.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [RecruitingWorkflowApiTest.php](../backend/tests/Feature/RecruitingWorkflowApiTest.php), [recruitingProgress.test.tsx](../frontend/tests/recruitingProgress.test.tsx), [2026_12_14_000006_score_revisions.php](../backend/database/migrations/2026_12_14_000006_score_revisions.php)

**Verification** — After moving two misplaced test fragments into the discovered suites, 8 isolated Pest cases with 94 assertions and 5 Vitest cases passed. Generated API types and formatted PHP.

**Limitations** — Historical edits before the migration cannot be reconstructed.

**Commit** — Search history for G08 on jobboard/indexed-backlog.

### 2026-12-14 · G09 · feat(recruiting): measure stage compliance and escalate overdue work

**Status** — Completed

**Goal** — Extend the existing stage limits and overdue dashboard.

**Changes** — Compute average hours to leave each stage, current overdue counts and percent meeting current limits. Recheck assignments, skip days off and notify the owner after one day overdue or immediately when the assignee is away.

**Files** — [EloquentStageDurationReport.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentStageDurationReport.php), [RecruitingSlaReminders.php](../backend/app/Infrastructure/Persistence/Eloquent/RecruitingSlaReminders.php), [openapi.json](../backend/resources/openapi.json), [RecruitingWorkflowApiTest.php](../backend/tests/Feature/RecruitingWorkflowApiTest.php), [StageDurations.tsx](../frontend/src/features/applications/presentation/components/StageDurations.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [recruitingProgress.test.tsx](../frontend/tests/recruitingProgress.test.tsx), [SlaCoverageTest.php](../backend/tests/Feature/SlaCoverageTest.php)

**Verification** — 19 Pest tests with 220 assertions, four Vitest tests, Pint and API generation passed.

**Limitations** — Compliance uses recorded transitions and current limits. Unassigned work retains its existing escalation policy.

**Commit** — Search history for G09 on jobboard/indexed-backlog.

### 2026-12-14 · G03 · test(journeys): cover late requests and enforce 90% lines and 85% branches

**Status** — Completed

**Goal** — Close gaps in failure and navigation coverage.

**Changes** — Exercise late responses, admin actions, activity ages, quiet hours, deferrals, resume handling, template retry and role-specific application views. Raise the aggregate Vitest thresholds.

**Files** — [JobApplicationForm.test.tsx](../frontend/src/features/applications/presentation/components/JobApplicationForm.test.tsx), [dashboardActions.test.tsx](../frontend/tests/dashboardActions.test.tsx), [dashboardFilters.test.tsx](../frontend/tests/dashboardFilters.test.tsx), [dashboardJourneys.test.tsx](../frontend/tests/dashboardJourneys.test.tsx), [vitest.config.mts](../frontend/vitest.config.mts), [listingBoundaries.test.tsx](../frontend/tests/listingBoundaries.test.tsx)

**Verification** — 913 Vitest cases passed across 68 files, lines 90.65% and branches 85.34%. No jsdom network errors. Typecheck and lint passed.

**Limitations** — Full release checks are recorded under G10.

**Commit** — Search history for G03 on jobboard/indexed-backlog.

### 2026-12-14 · G06 · fix(offers): parse individual benefit lines without cross-line matches

**Status** — Completed

**Goal** — Resolve the Sonar complexity finding and prevent unrelated offer text from appearing as benefits.

**Changes** — Scan bilingual labels line by line and skip blank values. The invitation retry case now asserts the recovered empty state explicitly.

**Files** — [CandidatePlanning.tsx](../frontend/src/features/applications/presentation/components/CandidatePlanning.tsx), [batchF.test.tsx](../frontend/tests/batchF.test.tsx), [invitations.test.tsx](../frontend/tests/invitations.test.tsx)

**Verification** — The new blank-line regression failed before the change. All 26 planning and invitation tests passed afterward.

**Limitations** — Full release checks are recorded under G10.

**Commit** — Search history for G06 on jobboard/indexed-backlog.

### 2026-12-14 · G10 · ci(release): verify a batch and consolidate local readiness evidence

**Status** — Completed

**Goal** — Run release checks against a clean revision and record readiness.

**Changes** — Add a PowerShell release runner, isolated browser runner, aggregate report and five fixture cases. Keep a stable SonarQube project version across retries from the same baseline. Record the actual Git revision separately. The report rejects a gate with no conditions.

**Files** — [README.md](../README.md), [NEXT_TASKS.md](../docs/NEXT_TASKS.md), [README.md](../frontend/README.md), [sonar-quality.ps1](../scripts/sonar-quality.ps1), [release-report.ps1](../scripts/release-report.ps1), [test-release-report.ps1](../scripts/test-release-report.ps1), [verify-browsers.ps1](../scripts/verify-browsers.ps1), [verify-release.ps1](../scripts/verify-release.ps1)

**Verification** — Application 8da8b25 against Batch F 9432bcb. All five report tests passed. The actual local report at output/batch-g/release/readiness.json passed every requirement. See measurements below.

**Limitations** — Ran the checks in stages with cached Docker images and an isolated SonarQube instance. The new top-level wrapper was syntax checked. Its entire clean-install path was not run as a single command. Hosted CI and staging have not evaluated this revision.

**Commit** — Search history for G10 on jobboard/indexed-backlog.

#### Batch G release checks

Release tooling commit `246e9c8` follows the tested application revision `8da8b25`. No application source changed after these checks. The verification machine retains local reports under `output/batch-g/`.

| Check | Result |
| --- | --- |
| Laravel | 231 Pest tests and 5,018 assertions passed with the recommendation scale test enabled. PCOV covered 6,947 of 7,259 statements (95.70%). Pint passed for changed PHP files. |
| Frontend | 913 Vitest cases in 68 files passed. V8 coverage reached 90.68% lines, 85.36% branches, 88.98% statements and 87.38% functions. No jsdom network errors. Lint, typecheck, build and API type regeneration passed. |
| Migration safety | Applied the three G migrations, rolled back three steps and reapplied on dedicated SQLite and MySQL databases. The development database was untouched. |
| Playwright | One uninterrupted run on the corrected application used three dedicated Compose projects. Chromium passed 55 cases including six visual checks. Firefox and WebKit passed 49 each. The staging journey was skipped once per engine. |
| SonarQube | Local previous-version gate against the Batch F snapshot passed after correcting a cross-line benefit match and a missing test assertion. New coverage was 96.2% with 0% duplication and zero new violations. Overall coverage was 92.0%, duplication 1.4%, bugs 0 and vulnerabilities 0. Reliability, security and maintainability all received A. |
| Report | The release report passed five fixture cases and the real evidence. The final report accepts the nonnumeric Sonar alert status separately from numeric metrics. |

**Release decision** — Local checks passed. Production promotion still depends on hosted CI and staging. Existing verification emails issued before the hash change require resending. Invitations without original timestamps expire on migration.

## Batch H · 2026-12-15

Batch G baseline is fbf5280.

### 2026-12-15 · H01 · feat(invitations): show expiry and retire overdue decisions

**Status** — Completed

**Goal** — Make invitation timing visible.

**Changes** — Use the earlier of membership expiry and 14 days. Localize dates and highlight the last 48 hours.

**Files** — [TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php), [openapi.json](../backend/resources/openapi.json), [InvitationLifecycleTest.php](../backend/tests/Feature/InvitationLifecycleTest.php), [Invitations.tsx](../frontend/src/features/applications/presentation/components/Invitations.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [invitations.test.tsx](../frontend/tests/invitations.test.tsx)

**Verification** — Pint, Pest with 26 assertions, type generation and 5 Vitest cases passed.

**Limitations** — Full release checks are recorded under H10.

**Commit** — `43d241e`.

### 2026-12-15 · H02 · feat(offers): explain contributions and confirm resets

**Status** — Completed

**Goal** — Let candidates correct their comparisons.

**Changes** — Show each weighted contribution, confirm default weights and clear individual ratings.

**Files** — [OfferScoring.tsx](../frontend/src/features/applications/presentation/components/OfferScoring.tsx), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [offerScoring.test.tsx](../frontend/tests/offerScoring.test.tsx)

**Verification** — All three scoring tests passed.

**Limitations** — Full release checks are recorded under H10.

**Commit** — `eb174b2`.

### 2026-12-15 · H03 · feat(interviews): compare past scorecard revisions with current answers

**Status** — Completed

**Goal** — Make reviewer changes visible.

**Changes** — Highlight score and feedback edits and show signed differences with revision dates.

**Files** — [InterviewScorecard.tsx](../frontend/src/features/interviews/presentation/components/InterviewScorecard.tsx), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [recruitingProgress.test.tsx](../frontend/tests/recruitingProgress.test.tsx)

**Verification** — Five recruiting progress tests passed.

**Limitations** — Full release checks are recorded under H10.

**Commit** — `20f97ff`.

### 2026-12-15 · H04 · feat(invitations): paginate, count and filter invitations in SQL

**Status** — Completed

**Goal** — Keep invitation history usable as it grows.

**Changes** — Return 20 rows, count all matching statuses and retain name, listing, Bangkok date, status and page in the URL.

**Files** — [TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php), [openapi.json](../backend/resources/openapi.json), [InvitationLifecycleTest.php](../backend/tests/Feature/InvitationLifecycleTest.php), [Invitations.tsx](../frontend/src/features/applications/presentation/components/Invitations.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [invitations.test.tsx](../frontend/tests/invitations.test.tsx)

**Verification** — Pint, API types, 31 Pest assertions and 6 Vitest tests passed.

**Limitations** — Full release checks are recorded under H10.

**Commit** — `20b64d1`.

### 2026-12-15 · H05 · feat(preferences): sync calendar filters and scoring weights across devices

**Status** — Completed

**Goal** — Share choices safely between browsers.

**Changes** — Provide explicit account save and load with version checks. Export and remove settings during closure. Correct a double-toggle race in the offer retry test.

**Files** — [CandidateDataExportController.php](../backend/app/Http/Controllers/Api/CandidateDataExportController.php), [EloquentCandidateAccountClosure.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentCandidateAccountClosure.php), [openapi.json](../backend/resources/openapi.json), [api.php](../backend/routes/api.php), [OfferScoring.tsx](../frontend/src/features/applications/presentation/components/OfferScoring.tsx), [CandidateCalendar.tsx](../frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [batchF.test.tsx](../frontend/tests/batchF.test.tsx), [PlanningPreferencesController.php](../backend/app/Http/Controllers/Api/PlanningPreferencesController.php), [2026_12_15_000001_planning_preferences.php](../backend/database/migrations/2026_12_15_000001_planning_preferences.php), [PlanningPreferencesTest.php](../backend/tests/Feature/PlanningPreferencesTest.php), [PreferenceSync.tsx](../frontend/src/features/applications/presentation/components/PreferenceSync.tsx), [preferenceSync.test.tsx](../frontend/tests/preferenceSync.test.tsx)

**Verification** — 10 Pest assertions and 26 frontend tests passed after stabilizing the retry fixture. Types regenerated.

**Limitations** — Local changes stay on this device until saved. Ratings remain private to the session.

**Commit** — `125fc92`.

### 2026-12-15 · H06 · feat(consent): remind candidates seven days before expiry

**Status** — Completed

**Goal** — Give candidates time to renew or withdraw.

**Changes** — Reuse deadline channels and delivery receipts, recheck expiry on delivery, link directly to the matching membership.

**Files** — [DeadlineReminders.php](../backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php), [DeadlineNotification.php](../backend/app/Notifications/DeadlineNotification.php), [th.json](../backend/lang/th.json), [TalentConsentTest.php](../backend/tests/Feature/TalentConsentTest.php), [ConsentDashboard.tsx](../frontend/src/features/applications/presentation/components/ConsentDashboard.tsx), [consents.test.tsx](../frontend/tests/consents.test.tsx)

**Verification** — 8 Pest cases with 73 assertions and two consent UI tests passed after correcting the fragment matcher.

**Limitations** — Uses the existing deadline email and in-app preferences.

**Commit** — `e266daf`.

### 2026-12-15 · H07 · feat(interviews): version and organize reusable scoring templates

**Status** — Completed

**Goal** — Reuse scorecards without rewriting evaluations.

**Changes** — Added searchable named templates, duplication, archiving and version selection.

**Files** — [openapi.json](../backend/resources/openapi.json), [api.php](../backend/routes/api.php), [InterviewScorecard.tsx](../frontend/src/features/interviews/presentation/components/InterviewScorecard.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [RubricLibraryController.php](../backend/app/Http/Controllers/Api/RubricLibraryController.php), [2026_12_15_000002_rubric_library.php](../backend/database/migrations/2026_12_15_000002_rubric_library.php), [RubricLibraryTest.php](../backend/tests/Feature/RubricLibraryTest.php), [RubricLibrary.tsx](../frontend/src/features/interviews/presentation/components/RubricLibrary.tsx), [rubricLibrary.test.tsx](../frontend/tests/rubricLibrary.test.tsx)

**Verification** — 9 Pest and 6 Vitest tests passed, Pint passed and types regenerated.

**Limitations** — Full release checks are recorded under H10.

**Commit** — `403e1ab`.

### 2026-12-15 · H08 · feat(workday): compare stage compliance using historical SLA limits

**Status** — Completed

**Goal** — Compare weekly or monthly completed-stage durations and delays.

**Changes** — Captured policy changes transactionally and added scoped filters, delay ranking and CSV.

**Files** — [RecruiterWorkdayController.php](../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php), [openapi.json](../backend/resources/openapi.json), [api.php](../backend/routes/api.php), [page.tsx](../frontend/src/app/(dashboard)/employer/workday/page.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [SlaTrends.php](../backend/app/Infrastructure/Persistence/Eloquent/SlaTrends.php), [2026_12_15_000003_stage_limit_history.php](../backend/database/migrations/2026_12_15_000003_stage_limit_history.php), [SlaTrendsTest.php](../backend/tests/Feature/SlaTrendsTest.php), [SlaAnalytics.tsx](../frontend/src/features/employer/presentation/SlaAnalytics.tsx), [slaTrends.test.tsx](../frontend/tests/slaTrends.test.tsx)

**Verification** — Pest 12 assertions, Vitest report test, typecheck and API type generation passed.

**Limitations** — Recruiters are current assignees. Stages preceding policy history are excluded from compliance and counted separately.

**Commit** — `b60a87d`.

### 2026-12-15 · H09 · perf(recruiting): index pool pages and verify concurrent recruiting writes

**Status** — Completed

**Goal** — Measure real MySQL reads, contested updates and Redis delivery.

**Changes** — Added a guarded compose.benchmark.yml workload (php tests/Benchmarks/Recruiting.php on a fresh project). EXPLAIN showed a user scan before the pool index. Fetch profiles and invitation names for page rows, skip redundant score writes.

**Files** — [TalentPoolController.php](../backend/app/Http/Controllers/Api/TalentPoolController.php), [TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php), [EloquentInterviewScorecards.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewScorecards.php), [2026_12_15_000004_pool_page_index.php](../backend/database/migrations/2026_12_15_000004_pool_page_index.php), [Recruiting.php](../backend/tests/Benchmarks/Recruiting.php)

**Verification** — 9 Pest tests passed. Median of three reads in ms before → after, 10k / 100k records each. Pool 52.69 → 10.68 / 483.62 → 94.43, inbox 101.13 → 74.18 / 1183.79 → 896.58, scorecard 1.77 → 1.30 / 1.16 → 1.38. Queries remained 3/2/3. Forked MySQL workers produced one decision and one conflict, preserved both score revisions. Two reminder sweeps delivered one database notification via Redis.

**Limitations** — Single employer, first page, one scorecard per interview. Inbox counts still scale with cohort size. Scorecard reads showed no consistent improvement.

**Commit** — `f24028b`.

### 2026-12-15 · H10 · test(release): exercise recovery paths and enforce Batch H quality thresholds

**Status** — Local checks passed · Hosted CI and staging pending

**Goal** — Run the full release workflow against Batch G.

**Changes** — Aligned 13 PHP files with Pint and added scanner transport, pool withdrawal, reporting, settings, notification and recruiter journey tests. Corrected SLA button types. Raised local coverage requirements and supported a trusted dependency archive and private scanner network.

**Files** — [Complete file manifest](BATCH_H_RELEASE.md#changed-files), [test-release-report.ps1](../scripts/test-release-report.ps1), [TalentConsentTest.php](../backend/tests/Feature/TalentConsentTest.php), [SlaAnalytics.tsx](../frontend/src/features/employer/presentation/SlaAnalytics.tsx), [accountJourneys.test.tsx](../frontend/tests/accountJourneys.test.tsx), [dashboardJourneys.test.tsx](../frontend/tests/dashboardJourneys.test.tsx), [moderationJourneys.test.tsx](../frontend/tests/moderationJourneys.test.tsx), [notificationCenter.test.tsx](../frontend/tests/notificationCenter.test.tsx), [pipelineJourneys.test.tsx](../frontend/tests/pipelineJourneys.test.tsx), [release-report.ps1](../scripts/release-report.ps1), [sonar-quality.ps1](../scripts/sonar-quality.ps1), [verify-release.ps1](../scripts/verify-release.ps1), [ScannerTransportTest.php](../backend/tests/Unit/ScannerTransportTest.php), [releaseJourneys.test.tsx](../frontend/tests/releaseJourneys.test.tsx)

**Verification** — The complete local release workflow passed on `3ee4c57`. See the [Batch H verification report](BATCH_H_RELEASE.md).

**Limitations** — Local verification passed with cached dependencies and images. Hosted CI and staging remain pending.

**Commit** — `2845f89`, `b6550d1`, `3ee4c57`.

## Batch I · Phase 1 · 2026-12-15

### 2026-12-15 · I01 · feat(invitations): show applied filters and reset the inbox

**Status** — Completed locally

**Goal** — Make active filters easy to inspect and remove.

**Changes** — Added removable filter indicators for both roles and reset unsaved inputs. Filter changes return to page one while preserving unrelated URL state.

**Files** — [Invitations.tsx](../frontend/src/features/applications/presentation/components/Invitations.tsx), [invitations.test.tsx](../frontend/tests/invitations.test.tsx), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts)

**Verification** — Seven invitation tests passed, including the regression case that initially failed for missing filter indicators.

**Limitations** — Focused component tests only.

**Commit** — `788bbfc`

### 2026-12-15 · I02 · feat(interviews): browse and restore archived scorecard templates

**Status** — Completed locally

**Goal** — Recover an archived template without changing its history.

**Changes** — Added archive search, read-only version previews and a workspace-scoped restore route with version checks. Updated OpenAPI and regenerated types.

**Files** — [RubricLibraryController.php](../backend/app/Http/Controllers/Api/RubricLibraryController.php), [openapi.json](../backend/resources/openapi.json), [api.php](../backend/routes/api.php), [RubricLibraryTest.php](../backend/tests/Feature/RubricLibraryTest.php), [RubricLibrary.tsx](../frontend/src/features/interviews/presentation/components/RubricLibrary.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [rubricLibrary.test.tsx](../frontend/tests/rubricLibrary.test.tsx)

**Verification** — Archive regression failed before implementation. Nine Pest tests (113 assertions), two Vitest tests and Pint passed.

**Limitations** — Restoring an already active template returns a conflict.

**Commit** — `e65fda1`

### 2026-12-15 · I03 · feat(invitations): refresh the open inbox at the next expiry

**Status** — Completed locally

**Goal** — Keep invitation decisions, counts and pagination current.

**Changes** — Both APIs calculate the next change across matching statuses and pages during aggregation. The open panel refreshes on invitation, Bangkok listing or membership expiry and corrects the URL when a page disappears.

**Files** — [TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php), [openapi.json](../backend/resources/openapi.json), [InvitationLifecycleTest.php](../backend/tests/Feature/InvitationLifecycleTest.php), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [Invitations.tsx](../frontend/src/features/applications/presentation/components/Invitations.tsx), [invitations.test.tsx](../frontend/tests/invitations.test.tsx)

**Verification** — Expiry regressions failed before implementation. Phase 1 passed 16 Pest tests (1,229 assertions), 15 Vitest tests, Pint, TypeScript, targeted ESLint and OpenAPI drift checks.

**Limitations** — Scheduled expiry only. Manual changes in another session require a reload. No full release scan for this phase.

**Commit** — `121ef20`

## Batch I · Phase 2

### 2026-12-15 · I04 · Invitation expiry reminders

**Status** — Completed locally

**Goal** — Remind candidates once in the last 48 hours of a pending invitation.

**Changes** — The five-minute deadline job checks invitation, membership and Bangkok listing deadlines. Delivery rechecks candidate eligibility and preferences. The reminder opens the pending inbox. English and Thai settings explain the shared deadline controls.

**Files** — DeadlineReminders.php, DeadlineNotification.php, th.json, InvitationLifecycleTest.php, Invitations.tsx, dashboard/notifications/page.tsx, jobSearchMessages.ts and invitations.test.tsx.

**Verification** — Two regression cases failed before implementation. 39 Pest tests (1,389 assertions), 15 Vitest tests, Pint, targeted ESLint and typecheck passed.

**Limitations** — Notification tests used fakes. No external mail or full release scan.

**Commit** — `f5a1f52`

### 2026-12-16 · I05 · feat(workday): save recruiter filters within each workspace

**Status** — Completed locally

**Goal** — Reuse applied filters across devices.

**Changes** — Private presets for talent, invitations and overdue applications support naming, recall, renaming and deletion. Pagination resets on recall.

**Files** — [RecruiterFilterController.php](../backend/app/Http/Controllers/Api/RecruiterFilterController.php), [2026_12_16_000001_create_recruiter_filter_presets.php](../backend/database/migrations/2026_12_16_000001_create_recruiter_filter_presets.php), [RecruiterFiltersTest.php](../backend/tests/Feature/RecruiterFiltersTest.php), [FilterPresets.tsx](../frontend/src/features/employer/presentation/FilterPresets.tsx), [filterPresets.test.tsx](../frontend/tests/filterPresets.test.tsx), [openapi.json](../backend/resources/openapi.json), [api.php](../backend/routes/api.php), [page.tsx](../frontend/src/app/%28dashboard%29/employer/workday/page.tsx), [Invitations.tsx](../frontend/src/features/applications/presentation/components/Invitations.tsx), [TalentPool.tsx](../frontend/src/features/applications/presentation/components/TalentPool.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts)

**Verification** — Pest passed 12 assertions including workspace isolation and duplicate names. 46 Vitest tests passed. Pint and OpenAPI generation ran.

**Limitations** — Full release checks are tracked in I10.

**Commit** — `592be49`

### 2026-12-16 · I06 · feat(interviews): compare and restore template versions

**Status** — Completed locally

**Goal** — Compare criteria and recover an earlier set.

**Changes** — Two version selectors highlight added, removed and moved criteria. Confirmed restore appends a new version through the optimistic save endpoint.

**Files** — [RubricComparison.tsx](../frontend/src/features/interviews/presentation/components/RubricComparison.tsx), [RubricLibrary.tsx](../frontend/src/features/interviews/presentation/components/RubricLibrary.tsx), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [rubricLibrary.test.tsx](../frontend/tests/rubricLibrary.test.tsx)

**Verification** — Eight rubric and recruiting Vitest cases passed including cancellation, comparisons and exact restore payload.

**Limitations** — Full release checks are tracked in I10.

**Commit** — `54e0780`

### 2026-12-16 · I07 · feat(recruiting): manage private follow-ups and due reminders

**Status** — Completed locally

**Goal** — Track private candidate tasks by workspace.

**Changes** — Added priority, Bangkok due dates, completion, private workday and application lists, and scheduled reminders respecting access and notification settings.

**Files** — [RecruiterFollowUpController.php](../backend/app/Http/Controllers/Api/RecruiterFollowUpController.php), [2026_12_16_000002_create_recruiter_follow_ups.php](../backend/database/migrations/2026_12_16_000002_create_recruiter_follow_ups.php), [RecruiterFollowUpTest.php](../backend/tests/Feature/RecruiterFollowUpTest.php), [FollowUps.tsx](../frontend/src/features/employer/presentation/FollowUps.tsx), [followUps.test.tsx](../frontend/tests/followUps.test.tsx), [DeadlineReminders.php](../backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php), [DeadlineNotification.php](../backend/app/Notifications/DeadlineNotification.php), [th.json](../backend/lang/th.json), [openapi.json](../backend/resources/openapi.json), [api.php](../backend/routes/api.php), [page.tsx](../frontend/src/app/%28dashboard%29/dashboard/notifications/page.tsx), [page.tsx](../frontend/src/app/%28dashboard%29/employer/messages/[owner]/[application]/page.tsx), [page.tsx](../frontend/src/app/%28dashboard%29/employer/workday/page.tsx), [JobApplicationDetailView.tsx](../frontend/src/features/applications/presentation/components/JobApplicationDetailView.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts)

**Verification** — 6 Pest tests (89 assertions), 44 Vitest tests, typecheck and lint passed.

**Limitations** — Full release checks are tracked in I10.

**Commit** — `366441e`

## Batch I · Phase 3

### 2026-12-16 · I08 · feat(recruiting): preserve stage ownership for SLA reports

**Status** — Completed locally

**Goal** — Distinguish responsibility at entry from current assignment.

**Changes** — Recorded assignment changes in the assignment transaction and snapshot active stage owners. Grouped reports and CSV by both identities and marked missing legacy history.

**Files** — [2026_12_16_000003_record_assignment_history.php](../backend/database/migrations/2026_12_16_000003_record_assignment_history.php), [ManageApplicationAssignment.php](../backend/app/Application/JobApplications/UseCases/ManageApplicationAssignment.php), [JobApplicationRepository.php](../backend/app/Domain/JobApplications/Repositories/JobApplicationRepository.php), [AssignmentEscalation.php](../backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php), [EloquentJobApplicationRepository.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationRepository.php), [EloquentJobApplicationTimeline.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationTimeline.php), [ScheduledReassignments.php](../backend/app/Infrastructure/Persistence/Eloquent/ScheduledReassignments.php), [SlaTrends.php](../backend/app/Infrastructure/Persistence/Eloquent/SlaTrends.php), [WorkloadRebalance.php](../backend/app/Infrastructure/Persistence/Eloquent/WorkloadRebalance.php), [openapi.json](../backend/resources/openapi.json), [SlaTrendsTest.php](../backend/tests/Feature/SlaTrendsTest.php), [SlaAnalytics.tsx](../frontend/src/features/employer/presentation/SlaAnalytics.tsx), [openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts), [jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts), [slaTrends.test.tsx](../frontend/tests/slaTrends.test.tsx)

**Verification** — 2 Pest tests (22 assertions) and the SLA export Vitest passed.

**Limitations** — Historical IDs use current display names. Existing events have no inferred owners.

**Commit** — `9f77402`

### 2026-12-16 · I09 · perf(recruiting): index inbox pages and active pool counts

**Status** — Completed locally

**Goal** — Reduce large inbox latency and verify concurrent outcomes.

**Changes** — Used a covering conversion index, workspace-scoped open listings and time-ordered pages for large MySQL result sets. Counts and pages share a transaction. Indexed inactive users for pool totals. Added filtered timing and post-race checks.

**Files** — [2026_12_16_000004_invitation_read_indexes.php](../backend/database/migrations/2026_12_16_000004_invitation_read_indexes.php), [TalentPoolController.php](../backend/app/Http/Controllers/Api/TalentPoolController.php), [TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php), [Recruiting.php](../backend/tests/Benchmarks/Recruiting.php), [TalentConsentTest.php](../backend/tests/Feature/TalentConsentTest.php)

**Verification** — 14 Pest tests (146 assertions). MySQL medians at 10k/100k were 36.90/478.35 ms inbox, 42.96/506.88 ms pending page two and 6.02/29.51 ms pool. Concurrent decisions, revision history and Redis deduplication passed.

**Limitations** — The 100k inbox exceeded 400 ms. Full aggregate counts still scan matching invitations.

**Commit** — `c2f8161`

## Batch I · Phase 4

### 2026-12-16 · I10 · test(release): cover recovery paths and enforce Batch I thresholds

**Status** — Completed locally

**Goal** — Verify the complete batch against 022c2ff.

**Changes** — Expanded recovery, visibility, pagination and moderation tests. Updated locked semver versions and required explicit zero new violations and higher coverage in the release decision.

**Files** — [ReleaseRecoveryTest.php](../backend/tests/Feature/ReleaseRecoveryTest.php), [releasePaths.test.tsx](../frontend/tests/releasePaths.test.tsx), [RecruiterFollowUpTest.php](../backend/tests/Feature/RecruiterFollowUpTest.php), [package-lock.json](../frontend/package-lock.json), [applicationDetailStates.test.tsx](../frontend/tests/applicationDetailStates.test.tsx), [notificationCenter.test.tsx](../frontend/tests/notificationCenter.test.tsx), [publicCatalog.test.tsx](../frontend/tests/publicCatalog.test.tsx), [release-report.ps1](../scripts/release-report.ps1), [test-release-report.ps1](../scripts/test-release-report.ps1)

**Verification** — Clean Composer and npm installs, npm audit with zero findings, full Pint, eight release fixtures, 253 Pest tests (5,226 assertions) and 36 focused UI tests passed. The release run passed 967 Vitest tests, migration rollback, API drift, lint, typecheck, build and SonarQube. Two Firefox cases timed out in the first run. The complete Firefox rerun passed, giving 153 distinct local browser passes across three engines. Three staging cases were skipped.

**Limitations** — See the [Batch I report](BATCH_I_RELEASE.md) for the full verification and outstanding checks.

**Commit** — `b377c5b`

## Batch J implementation

### 2026-12-16 · J01 · perf(bench): capture actual MySQL query plans

**Goal** — Identify work behind each read.

**Changes** — Opt-in BENCH_ANALYZE runs EXPLAIN ANALYZE on captured reads after timing. Added the phase index.

**Files** — backend/tests/Benchmarks/Recruiting.php, docs/NEXT_TASKS.md, docs/TASK_LOG.md

**Verification** — Captured actual times, row counts and loop counts in isolated MySQL at 10k.

**Limitations** — Final measurements are recorded in the Batch J report.

**Commit** — `9aa4870`

### 2026-12-16 · J02 · perf(bench): measure totals and page SQL separately

**Goal** — Attribute controller time to specific SQL.

**Changes** — Collected QueryExecuted timings per iteration and separated totals, pages and other statements.

**Files** — backend/tests/Benchmarks/Recruiting.php

**Verification** — PHP syntax passed. The full timed comparison follows in J03 and J04.

**Limitations** — Final measurements are recorded in the Batch J report.

**Commit** — `03db530`

### 2026-12-16 · J03 · perf(bench): report nearest-rank latency percentiles

**Goal** — Expose tail latency.

**Changes** — Use 30 measured reads by default with BENCH_RUNS from 3 to 100. Report first read and P50, P95 and P99 for controller and SQL phases.

**Files** — backend/tests/Benchmarks/Timings.php, backend/tests/Benchmarks/Recruiting.php

**Verification** — Validated percentiles against the sequence 1 to 100.

**Limitations** — Final measurements are recorded in the Batch J report.

**Commit** — `d9dfa2a`

### 2026-12-16 · J04 · perf(bench): add mixed multi-employer invitation workloads

**Goal** — Measure tenant size and status selectivity.

**Changes** — Seed 100k, 10k and 1k separate workspaces, varied ages, decisions, conversions and a name search. Share the database and Redis isolation guard.

**Files** — backend/tests/Benchmarks/BenchmarkBoot.php, backend/tests/Benchmarks/Scale.php, backend/tests/Benchmarks/Recruiting.php, backend/tests/Benchmarks/Timings.php

**Verification** — Verified 111,000 records. At 100k the first 30-read median was 486.86 ms, with 481.89 ms for aggregation and 2.64 ms for page SQL.

**Limitations** — Final measurements are recorded in the Batch J report.

**Commit** — `69fb185`

### 2026-12-16 · J05 · feat(invitations): seek forward using scoped cursors

**Goal** — Avoid growing offsets during forward browsing.

**Changes** — Return encrypted cursors bound to viewer, workspace, filters and page. Seek by timestamp, membership and listing with null timestamps last. Keep page-based URLs, back navigation and refresh. Regenerated API types.

**Files** — backend/app/Http/Controllers/Api/InvitationCursor.php, backend/tests/Feature/InvitationCursorTest.php, backend/app/Http/Controllers/Api/TalentResponsesController.php, backend/resources/openapi.json, frontend/src/features/applications/presentation/components/Invitations.tsx, frontend/src/infrastructure/http/generated/openapi.ts, frontend/tests/invitations.test.tsx

**Verification** — 9 Pest tests (96 assertions) and 10 UI tests passed. Fixed cursor validation when the page count shrinks.

**Limitations** — Final measurements are recorded in the Batch J report.

**Commit** — `7c32a6a`

### 2026-12-16 · J06 · perf(invitations): scope aggregate joins to workspace memberships

**Goal** — Reduce unnecessary cross-workspace reads.

**Changes** — Start employer aggregates and sparse pages with indexed membership lookups. Keep chronological seeks for high-volume pages. Isolate aggregate SQL in InvitationStatistics.

**Files** — backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php, backend/app/Http/Controllers/Api/TalentResponsesController.php

**Verification** — Nine feature tests passed. Mixed 10k inbox P50 fell from 166.87 ms to 53.09 ms in a three-read smoke run. Large 100k remained near 487 ms.

**Limitations** — Final measurements are recorded in the Batch J report.

**Commit** — `a5a1271`

### 2026-12-16 · J07 · perf(invitations): cache exact workspace totals with MySQL revisions

**Goal** — Avoid recounting unchanged statuses.

**Changes** — Use opt-in Redis for unfiltered employer totals and status filters. Transactional trigger versions and expiry boundaries invalidate counts. Candidate, search, date, nested transaction and non-Redis reads stay live.

**Files** — backend/database/drop-invitation-versions.sql, backend/database/invitation-versions.sql, backend/tests/Benchmarks/InvitationChanges.php, backend/app/Http/Controllers/Api/TalentResponsesController.php, backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php, backend/config/cache.php

**Verification** — Isolated MySQL and Redis passed rollback, decision, time-driven expiry, consent expiry, conversion and closure checks. A single decision needed a 461.97 ms recount.

**Limitations** — Opt-in SQL install requires MySQL trigger privileges and a paused writer window. Existing databases remain unchanged.

**Commit** — `4b3586d`

### 2026-12-16 · J08 · perf(invitations): recompute only changed membership ranges

**Goal** — Avoid full recounts after individual decisions.

**Changes** — Read versioned Redis summaries in one batch, aggregate missing 10k ID ranges and combine status, applications and earliest timestamps. Global invalidations still refresh all ranges.

**Files** — backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php, backend/tests/Benchmarks/InvitationChanges.php

**Verification** — An isolated 100k decision took 53.79 ms versus 461.97 ms for a full recount. Verified one range query and all seven change checks.

**Limitations** — Final measurements are recorded in the Batch J report.

**Commit** — `d2e7dd2`

### 2026-12-16 · J09 · test(load): exercise authenticated invitation pages with k6

**Goal** — Measure concurrent HTTP latency and verify response content.

**Changes** — Use a short-lived synthetic Sanctum token, four virtual users and alternating unfiltered and status-filtered pages on an internal network.

**Files** — backend/tests/Benchmarks/HttpToken.php, backend/tests/Benchmarks/inbox.js

**Verification** — 292 requests, zero failures, 584 checks passed. HTTP median 20.93 ms and P95 31.69 ms. Token revoked after the run.

**Limitations** — 20 seconds on the PHP development server with a 250 ms pause between requests. This is not a saturation test.

**Commit** — `f3b660f`

### 2026-12-16 · J10 · perf(scale): run million-row benchmarks and verify incremental totals

**Goal** — Check 1M invitation reads and exercise the complete workload.

**Changes** — Added guarded 1M fixtures, a disposable Compose runner, cache and partition tests and a deep-page parity check. Skip redundant full rebuild predicates. Avoid a pool anti-join when no inactive accounts exist.

**Files** — backend/tests/Feature/InvitationStatisticsTest.php, scripts/benchmark-invitations.ps1, backend/app/Http/Controllers/Api/TalentPoolController.php, backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php, backend/tests/Benchmarks/HttpToken.php, backend/tests/Benchmarks/InvitationChanges.php, backend/tests/Benchmarks/Scale.php, backend/tests/Benchmarks/inbox.js

**Verification** — MySQL 1M run completed. Page 4001 returned identical data at 13.44 ms by cursor versus 514.71 ms by offset. All 11 targeted backend tests and 968 frontend tests passed. Typecheck, lint, build, API drift and Pint passed.

**Limitations** — The first full recount remains expensive. See the report for repeats, HTTP tests, resource contention and operational prerequisites. The consent fixture uses a single native toggle after an intermittent test failure (64e7a76).

**Commit** — `15376c8`

## Batch K · Database portability

### 2026-12-16 · K01 · docs(database): audit SQL dependencies and index Batch K

**Goal** — Plan a second supported database.

**Changes** — Recorded driver-specific code paths and the four-phase plan.

**Files** — docs/BATCH_K_DATABASES.md, docs/NEXT_TASKS.md, docs/TASK_LOG.md

**Verification** — Inspected Compose, PHP drivers, Laravel configuration, migrations, tests and SQL call sites.

**Limitations** — Final measurements are recorded in the Batch K report.

**Commit** — `098d97d`

### 2026-12-16 · K02 · test(compose): isolate PostgreSQL and MySQL test services

**Goal** — Provide disposable test servers.

**Changes** — Added an internal network, tmpfs databases and dedicated credentials in an opt-in Compose overlay.

**Files** — compose.database-tests.yml

**Verification** — Compose config validated. Both services started without published host ports.

**Limitations** — Final measurements are recorded in the Batch K report.

**Commit** — `77e5226`

### 2026-12-16 · K03 · feat(database): enable PostgreSQL driver and repeatable snapshot reads

**Goal** — Support the existing pgsql connection.

**Changes** — Build PDO PostgreSQL alongside MySQL and SQLite. Set PostgreSQL repeatable read for multi-query cache fills.

**Files** — backend/Dockerfile, backend/config/database.php

**Verification** — Verified all three PDO modules in the isolated PHP runner and Laravel migrations on both servers.

**Limitations** — MySQL remains the default. Boost documentation lookup failed DNS in the internal network. Checked the installed Laravel connector.

**Commit** — `1ed6a97`

### 2026-12-16 · K04 · test(database): replay migrations on both SQL engines

**Goal** — Validate portability of migration history.

**Changes** — Add guarded migrate, reset and reapply checks without rewriting existing migrations.

**Files** — backend/tests/database-check.sh

**Verification** — Both isolated servers completed all 93 rollbacks and 93 reapplications.

**Limitations** — Fresh schema only. No existing data was moved.

**Commit** — `3f4654d`

### 2026-12-16 · K05 · fix(database): preserve search, analytics and cursor behavior across drivers

**Goal** — Resolve portability failures in the full suites.

**Changes** — Use portable aliases, case-insensitive search, driver-aware elapsed time, index hints, null ordering and JSON access. Wrap duplicate writes in savepoints. Compare decoded JSON and isolate the socket fork from database transactions.

**Files** — backend/tests/Unit/ScannerTransportTest.php, backend/app/Http/Controllers/Api/JobListingTemplateController.php, backend/app/Http/Controllers/Api/NotificationController.php, backend/app/Http/Controllers/Api/RecruiterFilterController.php, backend/app/Http/Controllers/Api/TalentPoolController.php, backend/app/Http/Controllers/Api/TalentResponsesController.php, backend/app/Infrastructure/Persistence/Eloquent/EloquentApplicationMessageRepository.php, backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingRepository.php, backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php, backend/tests/Feature/ReleaseRecoveryTest.php, backend/tests/Feature/ScannerTransportTest.php, backend/tests/Feature/ScreeningQuestionsApiTest.php

**Verification** — Reproduced 17 PostgreSQL and 5 MySQL failures. Rechecked scanner and talent consent on both, 7 passing per engine. Full matrix follows in K08.

**Limitations** — Final measurements are recorded in the Batch K report.

**Commit** — `3d1b843`

### 2026-12-16 · K06 · perf(postgres): index JSONB skills and nullable invitation ordering

**Goal** — Support substring skill searches and sorted page reads.

**Changes** — Convert application career snapshots to JSONB. Add a trigram GIN and covering B-tree with explicit null ordering.

**Files** — backend/database/migrations/2026_12_16_000005_postgres_search_indexes.php

**Verification** — Both engines replayed all 94 migrations. PostgreSQL EXPLAIN with sequential scans disabled confirmed both index paths.

**Limitations** — Requires pg_trgm privileges. Rollback retains the shared extension. JSONB normalizes key order. Plan eligibility alone does not prove speed.

**Commit** — `09c0e2e`

### 2026-12-16 · K07 · feat(postgres): invalidate invitation aggregates on transactional changes

**Goal** — Support opt-in Redis totals on PostgreSQL.

**Changes** — Provide atomic installation, range revision triggers, global invalidation for transfers, conversions and cascades, and a separate uninstall script.

**Files** — backend/database/drop-invitation-versions.pgsql.sql, backend/database/invitation-versions.pgsql.sql, backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php

**Verification** — PostgreSQL 16 installed and removed the trigger set using ON_ERROR_STOP. Mutation and expiry checks follow with the seeded benchmark.

**Limitations** — Pause writes during installation. Cache remains disabled by default.

**Commit** — `aaf18ac`

### 2026-12-16 · K08 · test(database): run Pest on disposable MySQL and PostgreSQL schemas

**Goal** — Verify the complete backend matrix.

**Changes** — Add a Compose wrapper with per-run project isolation and a temporary Pest configuration removed on exit.

**Files** — scripts/test-databases.ps1, backend/tests/database-check.sh

**Verification** — Ran the inner script on both isolated servers from archived sources. Each passed 253 tests with 5231 assertions and 3 skips. SQLite passed 255 with 5239 assertions and 1 skip. Pint passed.

**Limitations** — Two tests replay DDL specifically in SQLite. The optional recommendation stress test is separate. Discarded an earlier overlapping run after detecting inherited PostgreSQL settings and reran with explicit isolation.

**Commit** — `768f04e`

### 2026-12-16 · K09 · perf(bench): measure invitation workloads on PostgreSQL and MySQL

**Goal** — Run the same invitation workload across 10k, 100k and 1M workspaces.

**Changes** — Select the engine in the disposable runner, seed PostgreSQL via generate_series, capture its query plans and record seed time, server memory and data volume usage for both engines.

**Files** — compose.benchmark.pgsql.yml, backend/tests/Benchmarks/BenchmarkBoot.php, backend/tests/Benchmarks/Recruiting.php, backend/tests/Benchmarks/Scale.php, backend/tests/Benchmarks/Timings.php, scripts/benchmark-invitations.ps1

**Verification** — PostgreSQL 100k smoke completed, including mixed 10k, 248 HTTP requests, 496 passing checks, deep cursor equivalence and revision checks. Pint passed. Measured runs recorded in K10.

**Limitations** — HTTP load uses four local clients and a CLI server. Shared Docker host results are directional.

**Commit** — `94d0e12`

### 2026-12-16 · K09-fix · fix(postgres): scope repeatable reads to inbox snapshots

**Goal** — Resolve authenticated HTTP failures under shared-token load.

**Changes** — Remove the session-wide isolation setting. Request a repeatable snapshot only as the first operation in a top-level PostgreSQL inbox transaction.

**Files** — backend/app/Http/Controllers/Api/TalentResponsesController.php, backend/config/database.php

**Verification** — Reproduced 4/276 and 9/274 failed requests and captured PostgreSQL concurrent update errors on personal_access_tokens. Both database suites passed again with 253 tests per engine. Pint passed.

**Limitations** — Final k6 and gate results are reported in K10. Supersedes the connection-wide setting from K03.

**Commit** — `d554e30`

### 2026-12-16 · K10 · docs(database): compare measured performance and operational tradeoffs

**Goal** — Choose a development default from real measurements.

**Changes** — Publish controller, HTTP, cache mutation and resource results, limitations, reproduction commands and a linked file manifest. Update README and the phase index.

**Files** — README.md, docs/BATCH_K_DATABASES.md, docs/NEXT_TASKS.md, docs/TASK_LOG.md

**Verification** — Four final load runs passed all 1087 requests and 2174 checks. Both databases passed mutation checks. Local gate passed at d554e30 with 94.6% coverage and 91.4% new coverage. Verified 32 links in the report.

**Limitations** — Shared Docker Desktop host, synthetic rows and no hosted CI or production rollout. Keep MySQL as default. Investigate PostgreSQL name search at scale.

**Commit** — Search for K10 in local history.

## Batch L · Localization, themes and responsive UI

### 2026-12-17 · L01 · fix(ui): remove framework labels and redundant job totals

**Goal** — Prioritize job results over implementation details.

**Changes** — Remove the stats banner, framework references, and duplicate applications link. Keep filters and the matching count.

**Files** — docs/TASK_LOG.md, frontend/src/app/(dashboard)/employer/jobs/page.tsx, frontend/src/app/(dashboard)/jobseeker/browse/page.tsx, frontend/src/app/layout.tsx, frontend/src/features/auth/presentation/components/LoginForm.tsx, frontend/src/features/auth/presentation/components/RegisterForm.tsx, frontend/src/infrastructure/localization/jobSearchMessages.ts, frontend/tests/jobSearchAndListing.test.tsx

**Verification** — Search regression reproduced twice before the change. All four search tests passed after it.

**Limitations** — Cross-role browser checks are recorded in L10.

**Commit** — `cb87787`

### 2026-12-17 · L02 · fix(ui): pair inbox text and surface colors

**Goal** — Restore legibility in Messages.

**Changes** — Explicitly pair foreground and background. Remove partial dark overrides pending palette support in L06.

**Files** — frontend/src/app/globals.css, frontend/src/features/applications/presentation/components/ConversationInbox.test.tsx, frontend/src/features/applications/presentation/components/ConversationInbox.tsx

**Verification** — Foreground regression failed first, then all four ConversationInbox tests passed.

**Limitations** — Cross-role browser checks are recorded in L10.

**Commit** — `2022f6a`

### 2026-12-17 · L03 · feat(locale): switch languages with one current-language button

**Goal** — Show one active language and persist the alternate choice.

**Changes** — Use a single EN or TH submitter with a translated action name, pending state and existing server/account persistence. Update cross-session and hiring browser selectors.

**Files** — frontend/e2e/continuous-hire.spec.ts, frontend/e2e/job-search-language.spec.ts, frontend/src/infrastructure/localization/JobSearchLanguagePicker.tsx

**Verification** — Inspected both public and authenticated save paths and the language switching assertions. Browser execution follows in L10.

**Limitations** — Cross-role browser checks are recorded in L10.

**Commit** — `b319b4e`

### 2026-12-17 · L04 · fix(jobseeker): localize profile, resume and interview controls

**Goal** — Honor the saved locale across candidate pages.

**Changes** — Translate forms, confirmations, status cards, errors and accessible labels. Localize dates and overlay the native file control with a translated filename display.

**Files** — frontend/tests/localePages.test.tsx, frontend/src/app/(dashboard)/jobseeker/applications/page.tsx, frontend/src/app/(dashboard)/jobseeker/career-profile/page.tsx, frontend/src/app/(dashboard)/jobseeker/interviews/page.tsx, frontend/src/app/(dashboard)/jobseeker/resumes/page.tsx, frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx, frontend/src/infrastructure/localization/jobSearchMessages.ts

**Verification** — Both new Thai tests failed before the change. 161 targeted tests and typecheck passed.

**Limitations** — Names, filenames and employer-entered text remain as supplied.

**Commit** — `39aabc3`

### 2026-12-17 · L05 · feat(locale): translate recruiting and administration interfaces

**Goal** — Carry locale through team, listing, analytics, moderation, hiring and operations tools.

**Changes** — Add a Thai dashboard dictionary and localize static controls and screen reader labels. Localize dashboard dates, chart series and several status and action labels.

**Files** — frontend/src/infrastructure/localization/dashboard.th.json, frontend/src/app/(dashboard)/admin/audit-log/page.tsx, frontend/src/app/(dashboard)/admin/dashboard/page.tsx, frontend/src/app/(dashboard)/admin/listing-reports/[id]/page.tsx, frontend/src/app/(dashboard)/admin/listing-reports/page.tsx, frontend/src/app/(dashboard)/admin/operations/page.tsx, frontend/src/app/(dashboard)/admin/operations/resume-retention/page.tsx, frontend/src/app/(dashboard)/dashboard/notifications/page.tsx, frontend/src/app/(dashboard)/employer/analytics/page.tsx, frontend/src/app/(dashboard)/employer/company-profile/page.tsx, frontend/src/app/(dashboard)/employer/interviews/page.tsx, frontend/src/app/(dashboard)/employer/jobs/[id]/applicants/page.tsx, frontend/src/app/(dashboard)/employer/jobs/[id]/edit/page.tsx, frontend/src/app/(dashboard)/employer/jobs/[id]/preview/page.tsx, frontend/src/app/(dashboard)/employer/jobs/new/page.tsx, frontend/src/app/(dashboard)/employer/jobs/page.tsx, frontend/src/app/(dashboard)/employer/jobs/templates/page.tsx, frontend/src/app/(dashboard)/employer/messages/[owner]/[application]/page.tsx, frontend/src/app/(dashboard)/employer/team/page.tsx, frontend/src/app/team-invitation/page.tsx, frontend/src/features/admin/presentation/components/AdminAuditLogPanel.tsx, frontend/src/features/admin/presentation/components/ListingReportPagination.tsx, frontend/src/features/admin/presentation/components/ModerationAppealsPanel.tsx, frontend/src/features/applications/presentation/components/ApplicantPipeline.tsx, frontend/src/features/applications/presentation/components/ApplicationMessages.tsx, frontend/src/features/applications/presentation/components/HiringReport.tsx, frontend/src/features/applications/presentation/components/JobOfferHistory.tsx, frontend/src/features/applications/presentation/components/OfferApprovalPanel.tsx, frontend/src/features/applications/presentation/components/OnboardingChecklist.tsx, frontend/src/features/applications/presentation/components/RecruiterNotes.tsx, frontend/src/features/applications/presentation/components/SendJobOfferForm.tsx, frontend/src/features/applications/presentation/components/StageDurations.tsx, frontend/src/features/auth/presentation/components/AccountSettingsDialog.tsx, frontend/src/features/auth/presentation/components/DashboardRoleGuard.tsx, frontend/src/features/auth/presentation/components/LoginForm.tsx, frontend/src/features/auth/presentation/components/RegisterForm.tsx, frontend/src/features/employer/presentation/Rebalance.tsx, frontend/src/features/employer/presentation/components/EmployerJobForm.tsx, frontend/src/features/employer/presentation/components/OnboardingTemplateEditor.tsx, frontend/src/features/employer/presentation/components/RecruitingRounds.tsx, frontend/src/features/interviews/presentation/components/InterviewAvailabilityMessage.tsx, frontend/src/features/interviews/presentation/components/InterviewChoicePanel.tsx, frontend/src/features/interviews/presentation/components/InterviewFeedbackPanel.tsx, frontend/src/features/interviews/presentation/components/InterviewRescheduleProposalPanel.tsx, frontend/src/features/interviews/presentation/components/InterviewRescheduleRequestForm.tsx, frontend/src/features/interviews/presentation/components/InterviewScheduleChange.tsx, frontend/src/features/interviews/presentation/components/InterviewScheduleForm.tsx, frontend/src/features/interviews/presentation/components/InterviewScorecard.tsx, frontend/src/features/notifications/presentation/components/NotificationCenterDropdown.tsx, frontend/src/infrastructure/localization/JobSearchLanguageProvider.tsx, frontend/src/infrastructure/localization/jobSearchMessages.ts, frontend/tests/routeContracts.test.tsx

**Verification** — Ran the frontend suite. 968 passed and two previous language-button assertions failed. Updated the contract and all 10 route checks passed.

**Limitations** — Dynamic API content and user-written strings can remain in their original language. See L10 for tested scope.

**Commit** — `7c5aff6`

### 2026-12-17 · L06 · feat(theme): support light, dark and system palettes

**Goal** — Provide manual and OS-driven themes without resetting forms.

**Changes** — Read the device preference cookie on the server and share theme selection across headers. Pair foregrounds and surfaces for forms, panels and charts.

**Files** — frontend/src/infrastructure/localization/ThemePicker.tsx, frontend/tests/theme.test.tsx, frontend/src/app/globals.css, frontend/src/app/layout.tsx, frontend/src/infrastructure/localization/JobSearchLanguagePicker.tsx

**Verification** — Theme and route tests passed, 11 checks. Browser coverage follows in L10.

**Limitations** — Preference is browser-local. System follows the operating system.

**Commit** — `831f236`

### 2026-12-17 · L07 · feat(navigation): compact account controls and mobile workspace tabs

**Goal** — Reduce stacked header rows.

**Changes** — Use a scrollable workspace navigation row, retain active links and accessible names, and compact account controls at narrower widths.

**Files** — frontend/src/app/jobs/layout.tsx, frontend/src/features/auth/presentation/components/DashboardSessionHeader.tsx

**Verification** — 14 header and route tests passed.

**Limitations** — Cross-role browser checks are recorded in L10.

**Commit** — `cea84e4`

### 2026-12-17 · L08 · feat(search): prioritize filters and matching jobs

**Goal** — Get users to listings sooner.

**Changes** — Move optional job tools below results with jump links. Remove the implicit 200000 salary cap so unfiltered browsing includes higher salaries.

**Files** — frontend/src/app/(dashboard)/jobseeker/browse/page.tsx, frontend/src/infrastructure/localization/jobSearchMessages.ts

**Verification** — 26 search and discovery tests passed.

**Limitations** — The default result set can include more jobs. Explicit salary filters remain available.

**Commit** — `b805849`

### 2026-12-17 · L09 · feat(dashboards): compact status filters and clarify empty inboxes

**Goal** — Improve mobile density and prevent Thai action labels wrapping into narrow columns.

**Changes** — Hide redundant interview counters when empty, retain the selector, add compact pressed-state filters, arrange narrower dashboards in two columns and distinguish unread empty states.

**Files** — frontend/e2e/application-messages.spec.ts, frontend/src/app/(dashboard)/admin/dashboard/page.tsx, frontend/src/app/(dashboard)/employer/interviews/page.tsx, frontend/src/app/(dashboard)/employer/jobs/page.tsx, frontend/src/app/(dashboard)/jobseeker/interviews/page.tsx, frontend/src/features/applications/presentation/components/ConversationInbox.test.tsx, frontend/src/features/applications/presentation/components/ConversationInbox.tsx, frontend/src/infrastructure/localization/jobSearchMessages.ts

**Verification** — 183 tests passed after updating the unread-only message expectations.

**Limitations** — Cross-role browser checks are recorded in L10.

**Commit** — `cba0c08`

### 2026-12-17 · L10 · test(ui): cover role, theme, language and viewport combinations

**Goal** — Protect localized responsive interfaces and stored preferences.

**Changes** — Add 36 layout checks plus the four Thai routes, OS theme checks, focus and current tab visibility. Refresh six reviewed baselines, adjust chart labels and separate the mobile application fixture from hiring.

**Files** — frontend/e2e/01-locale-theme.visual.spec.ts, frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/admin-desktop.png, frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/admin-mobile.png, frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/employer-desktop.png, frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/employer-mobile.png, frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/jobseeker-desktop.png, frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/jobseeker-mobile.png, frontend/e2e/mobile-job-search.spec.ts, frontend/src/app/globals.css, frontend/src/features/auth/presentation/components/DashboardSessionHeader.tsx, frontend/src/infrastructure/localization/JobSearchLanguagePicker.tsx

**Verification** — All matrix cases, six snapshot comparisons, 972 unit tests, ESLint, TypeScript and production build passed.

**Limitations** — These are sampled desktop, tablet and mobile Chromium checks. Full run and gate results are recorded in the report.

**Commit** — `1790f4b`

### 2026-12-17 · L08a · fix(search): use singular saved job count and verify filter state

**Goal** — Fix the stale heading assertion found in the full Chromium run.

**Changes** — Check the pressed filter and the visible count. Use the singular noun for one saved job.

**Files** — frontend/e2e/interview-scheduling.spec.ts, frontend/src/infrastructure/localization/jobSearchMessages.ts

**Verification** — See [Batch L results](BATCH_L_UI.md) for checks and limitations.

**Commit** — `594d87e`

### 2026-12-17 · L09a · refactor(interviews): share localized status filters

**Goal** — Resolve the duplicated status controls identified by SonarQube.

**Changes** — Share the filter buttons while retaining separate scheduled labels.

**Files** — frontend/src/app/(dashboard)/employer/interviews/page.tsx, frontend/src/app/(dashboard)/jobseeker/interviews/page.tsx, frontend/src/features/interviews/presentation/components/InterviewStatusFilters.tsx

**Verification** — See [Batch L results](BATCH_L_UI.md) for checks and limitations.

**Commit** — `f813f18`

### 2026-12-17 · L05a · fix(locale): translate application status, dates and decisions

**Goal** — Keep application history and employer applicant controls in the chosen language.

**Changes** — Translate dynamic labels, stage actions, and confirmations. Share a locale-aware date formatter. A new Thai option test failed before the fix and passed afterwards along with six related checks.

**Files** — frontend/src/app/(dashboard)/jobseeker/applications/page.tsx, frontend/src/app/(dashboard)/employer/jobs/[id]/applicants/page.tsx, frontend/src/features/applications/presentation/components/ApplicantPipeline.tsx, frontend/src/infrastructure/localization/dashboard.th.json, frontend/tests/applicationHistory.test.tsx, frontend/src/infrastructure/localization/JobSearchLanguageProvider.tsx

**Verification** — See [Batch L results](BATCH_L_UI.md) for checks and limitations.

**Commit** — `07b0959`

### 2026-12-17 · L10a · test(interviews): verify attendance on the scheduled interview card

**Goal** — Avoid ambiguity between the status filter and the actual interview badge.

**Changes** — Use the same interview article before and after confirmation and mobile reload. The corrected lifecycle and no-show tests passed on isolated fixtures.

**Files** — frontend/e2e/interview-scheduling.spec.ts

**Verification** — See [Batch L results](BATCH_L_UI.md) for checks and limitations.

**Commit** — `78487d7`

### 2026-12-17 · L10-report · docs(ui): record Batch L checks and rollout limits

**Goal** — Record completed phases, evidence, and verification boundaries.

**Changes** — Link the ten task commits and four follow-ups, list affected files and document language and theme settings.

**Files** — README.md, docs/BATCH_L_UI.md, docs/NEXT_TASKS.md, frontend/README.md

**Verification** — See [Batch L results](BATCH_L_UI.md) for checks and limitations.

**Commit** — Search for L10-report in local history.

### 2026-12-17 · Bilingual demo database

**Goal** — Provide realistic Thai and English data for hands-on UI checks without modifying development or browser test fixtures.

**Changes** — Added a dedicated Compose preview on 127.0.0.1 port 3002 with persistent SQLite, private sample PDFs and isolated mail. Created 27,400 core rows and 15,393 supporting rows. See [demo instructions](../backend/README.md#bilingual-local-demo).

**Files** — docker-compose.demo.yml, backend/database/seeders/DemoSeeder.php, backend/database/seeders/samples/{en,th}.pdf, backend/tests/Feature/DemoSeederTest.php, backend/README.md and docs/TASK_LOG.md.

**Verification** — Fixed a saved-search timestamp mismatch, date-only application deadlines and missing availability fields. Pint passed after formatting. The isolated Pest suite passed 257 tests with 5,276 assertions including the optional recommendation benchmark. Chrome visited 21 pages across three roles. The Thai in-app preview displayed 350 published jobs.

**Limitations** — Sample PDFs repeat. The demo uses local Docker images and the same backend source and dependencies as the isolated test setup. Browser checks sampled visible states and API responses. No production data or outgoing email.

**Commit** — Pending.

### 2026-12-23 · Workspace deadlock retry

**Status** — Completed locally

**Goal** — Employer writes that lose a database deadlock should be retried instead of returning a 500 response.

**Changes** — `RecruitingWorkspaceAccess` wraps employer writes in a transaction with three attempts, but the router rendered a deadlock into a response before the transaction could see it. The middleware now rethrows deadlocks and lock timeouts so the whole request is rolled back and retried. Other errors are unchanged. No API or schema change.

**Files** — backend/app/Http/Middleware/RecruitingWorkspaceAccess.php, backend/tests/Unit/RecruitingWorkspaceRetryTest.php, backend/tests/Integration/JobWorkflowConcurrencyTest.php

**Verification** — Before the fix, a real MySQL 8.0 deadlock returned 500 and the request ran once. Afterwards the isolated SQLite suite passed 259 tests with one optional benchmark skipped, run as six parallel shards. All seven MySQL concurrency tests passed on an in-memory database. An earlier MySQL run on a busy disk had one failure in the last hiring slot test, which reached its ten-second startup limit. It passed alone and in the full rerun. Pint passed. Sonar analysis was not run.

**Follow-up** — A lock wait timeout is also retried, so a blocked request can wait up to three times the MySQL timeout. Account closure and interview changes still take their locks in opposite orders.

**Commit** — Search for "retry deadlocked employer writes" in local history.

## 2026-12-23 · Batch M · Reliability, structure and release readiness

Backend checks ran in throwaway containers: SQLite in memory for the main suite and MySQL 8.0 on tmpfs for the race tests. No development database was used. Sonar analysis was not run.

### 2026-12-23 · M01 · Hosted CI

**Status** — In progress

**Goal** — Back up the local commits and get every hosted check passing.

**Changes** — Pushed the branch after scanning the unpushed commits for secrets. The first run failed on newly published dependency advisories. Updated the indirect `es-toolkit` (1.46.1 to 1.54.0) and `vite` (6.4.5 to 6.4.6) inside their allowed ranges, and the test-only `jsdom` from 26.1.0 to 27.0.1, the first version with a patched `parse5`. The newer `jsdom` reports hidden spans as inline, which made Testing Library join their text to the visible label, so three components now keep the space outside the hidden text. The visible text is unchanged. One consent test was also adjusted for the new version.

Then fixed what SonarCloud reported on the pull request: a CSV header that passed the column index to the translation function, dependency install scripts and unpinned `npx` calls in CI and the staging script, shell tests, and three tests without a direct assertion.

**Files** — frontend/package.json, frontend/package-lock.json, templates/page.tsx, resume-retention/page.tsx, RecruitingRounds.tsx

**Verification** — Both `npm audit` commands from CI pass. All 974 frontend tests, lint, type checking and the production build pass.

**Hosted CI** — Every job passed for `7cd37ae`, including the browser suite and the staging rehearsal in Chromium, Firefox and WebKit. The two jobs that publish and deploy to a real staging server were skipped because no server is configured.

**Follow-up** — SonarCloud dropped from 22 findings to 4. Its gate failed at that point and passed after the next two entries. It reported that both Docker images run as root. See [containers without root](#2026-12-23--containers-without-root). Two reports about focusable scroll areas are intentional, because keyboard users need them to scroll.

### 2026-12-23 · M02 · One lock order

**Status** — Completed locally

**Goal** — Prevent deadlocks between account closure, interviews, assignment and submissions instead of relying on retries.

**Changes** — Writes now take locks in this order: reassignment plan, assignment rule, team membership, application, listing, then accounts by ID. Account closure locks applications before the candidate. Workspace permission checks lock only the membership, not the owner's account. Assignment locks the membership and application before the recruiter. Submissions lock both accounts by ID. Scheduled reassignments recheck the owner after the applications are locked. No API or schema change.

**Files** — EloquentCandidateAccountClosure, EloquentJobApplicationRepository, EloquentRecruitingTeamRepository, WorkloadRebalance, AssignmentEscalation, ScheduledReassignments, ManageApplicationAssignment, backend/tests/Integration/LockOrderTest.php, backend/tests/Support/run-api-request.php, backend/phpunit.mysql.xml

**Verification** — Six new MySQL tests hold one row and require the later row to stay free. Five failed before the change and all pass after it. The full race suite and the main suite pass.

**Follow-up** — Two simultaneous schedules in one workspace with no pending plan can still deadlock on a gap lock. The transaction retries it. The order was checked on MySQL only.

### 2026-12-23 · M03 · Duplicate recruiter notes

**Status** — Completed locally

**Goal** — A double click or a retry after a lost response should not save the same note twice.

**Changes** — Notes accept an optional `clientKey`, unique per application and author. Repeating a key returns the saved note, and reusing it for different text returns 422. The form keeps its key until the save succeeds or the text changes. Added a nullable column and unique index.

**Files** — ManageRecruiterNotes, EloquentRecruiterNoteRepository, RecruiterNoteController, CreateRecruiterNoteRequest, the 2026_12_23_000001 migration, openapi.json, RecruiterNotes.tsx, LaravelRecruiterNoteRepository.ts and their tests

**Verification** — An API test covers retries, conflicts and requests without a key. A MySQL test sends the same note twice in parallel and finds one row. A frontend test checks that a retry reuses the key.

**Follow-up** — Requests without a key still create a note each time, so tabs opened before deployment keep working. A repeated request is still listed in the team activity log. Run the migration before deploying the frontend.

### 2026-12-23 · M04 · Query growth checks

**Status** — Completed locally

**Goal** — Catch N+1 queries automatically and remove the ones in workload planning.

**Changes** — Lazy loading now throws outside production. Workload previews and automatic assignment read all recruiters' availability with one query and the workspace interviews with one more, instead of up to two queries per recruiter. The assignment rules and results are unchanged.

**Files** — AppServiceProvider, RecruiterAvailability, WorkloadRebalance, AssignmentEscalation, backend/tests/Feature/QueryCountTest.php

**Verification** — Twelve lists are measured with a few rows and again with more, and must use the same number of queries. Against the old workload code the preview test fails with 24 queries instead of 12. The main suite found no lazy loading.

**Follow-up** — The tests cover the main lists, not every endpoint. Applying a workload plan still writes one application at a time.

### 2026-12-23 · M06 · Production monitoring

**Status** — Completed locally

**Goal** — Make server errors, failed jobs, slow queries and deadlock retries visible in production.

**Changes** — Added a `monitoring` log channel with five events, listed in the [backend guide](../backend/README.md#production-monitoring). Database connections now report each deadlock or lock timeout, which Laravel otherwise retries silently. The existing `notification.delivery_failed` event keeps its name and fields and now goes to this channel. Events leave out request data, query values and exception messages. No dependency was added.

**Files** — backend/app/Infrastructure/Monitoring, AppServiceProvider, config/logging.php, config/database.php, .env.example, backend/README.md, ProductionMonitorTest, RecruitingWorkspaceRetryTest, ApplicationNotificationDeliveryTest

**Verification** — Tests cover each event, the slow query threshold and the omitted values. The main suite and the MySQL race suite pass on the new connections.

**Follow-up** — Alerts need `MONITORING_STACK` and a webhook on the server. Sending to Slack was not tested. A hosted error tracker would need a new dependency and approval.

### 2026-12-23 · M07 · Module boundaries

**Status** — Completed locally

**Goal** — Stop modules from depending on each other in both directions and block new unplanned imports.

**Changes** — JobApplications no longer imports Interviews. It declares an `ApplicationInterviews` contract for cancelling active interviews and finding the next action, and Interviews implements it. Notifications are still sent after the transaction commits. An architecture test lists the modules each module may import and rejects cycles.

**Files** — ApplicationInterviews, CoordinateApplicationInterviews, GetJobApplicationDetail, RespondToJobOffer, UpdateJobApplicationStatus, WithdrawJobApplication, AppServiceProvider, CleanArchitectureTest

**Verification** — The new test fails when the old use cases are restored. The main suite and all 14 MySQL race tests pass.

**Follow-up** — The rule covers the Domain and Application layers. Infrastructure and HTTP code is not split by module.

### 2026-12-23 · M08 · Database code out of controllers

**Status** — Completed locally

**Goal** — Keep queries and transactions out of the HTTP layer so controllers only handle access, validation and responses.

**Changes** — All 16 controllers that used the `DB` facade now call persistence classes. An architecture test rejects the `DB` facade and query builder anywhere in `app/Http`. Routes, response shapes and invitation cursors are unchanged.

**Behavior** — Some requests now validate their input before looking up the record. A request that is both invalid and aimed at a missing or closed record returns 422 where it previously returned 404 or 409. The invitation endpoints check the account role before validation.

**Files** — The 16 controllers, RecruiterWorkday, TalentPool, TalentInvitations, TalentConsents, InvitationCursor, ResumeRetention, OfferExtensions, CandidatePlans, ModerationTriage, NotificationHistory, RecruiterTools, RecruitingWorkspaceRecords, RubricLibrary, EloquentJobListingTemplates, CleanArchitectureTest

**Verification** — Main suite 279 passed with 1 optional benchmark skipped. All 14 MySQL race tests and Pint pass.

### 2026-12-23 · M09 · Cold invitation totals

**Status** — Completed locally

**Goal** — Stop visitors to a one-million-invitation inbox from waiting for a full recount.

**Changes** — Large workspaces are rebuilt in saved batches by one request at a time. A scheduled command, `invitations:warm-totals`, refreshes them every five minutes. Unused totals are kept for an hour instead of five minutes. The cache is still off by default.

**Files** — InvitationStatistics, TalentInvitations, routes/console.php, InvitationStatisticsTest, InvitationChanges benchmark, docs/BATCH_J_PERFORMANCE.md

**Verification** — A cold read of one million invitations took 11–18 seconds, down from about 21.5, and 0.09 seconds after a background refresh. The change checks pass on MySQL with one million rows and on PostgreSQL 16 with 100,000. Five new tests cover batches, an interrupted rebuild, waiting, a stuck lock and the disabled cache. Main suite 284 passed with 1 optional benchmark skipped. All 14 MySQL race tests and Pint pass.

**Follow-up** — A visitor who arrives between a reset and the next refresh still waits. See the [performance report](BATCH_J_PERFORMANCE.md#rebuilding-large-workspaces).

### 2026-12-23 · M10 · Architecture reference and SQLite rollback

**Status** — Completed locally

**Goal** — Make the architecture document match the code, and let every migration roll back on SQLite.

**Changes** — Rewrote the reference from the current code. It now covers the module map, the infrastructure and HTTP layers, the lock order and query growth checks. The recruiting rounds migration can now be rolled back on SQLite.

**Files** — backend/docs/ARCHITECTURE.md, backend/README.md, the recruiting rounds migration, MigrationRollbackTest

**Verification** — File counts, use cases, contracts, state changes and error responses were checked against the source on 23 December 2026. A test rolls every migration back and forward on SQLite.

**Git** — `6471a03` for the rollback

### 2026-12-23 · M05 · Browsers, staging rehearsal and accessibility

**Status** — Completed

**Goal** — Finish the checks Batch L left open: Firefox, WebKit, a staging rehearsal and a full accessibility audit.

**Changes** — A new browser test scans every page with axe-core for WCAG 2.2 A and AA, in light and dark, with collapsed sections, the notification center and account settings open. It found three contrast problems, now fixed: white text on light green buttons (3.65:1), pale gray notes such as "No resume attached" (2.63:1), and the selected analytics tab in dark mode (2.09:1). WCAG needs 4.5:1. The test uses the axe-core copy that the lint setup already installs, so no dependency was added.

**Files** — frontend/e2e/wcag-accessibility.spec.ts and 11 page and component files with color changes, plus the browse page and jobSearchAndListing.test.tsx

**Bug found in Firefox** — The private bookmark notes on the browse page closed themselves if opened before the account had loaded. They now appear once the account is known. A new unit test fails without the fix.

**Verification** — Full browser suites on a production build: Chromium 62 passed, WebKit 53 passed, Firefox 52 passed with that one failure. After the fix, the affected journey passed in all three engines. Each run skipped the test that needs a real staging server. The accessibility scan passes in all three engines with no violations. All 975 frontend unit tests pass with the fix. The staging rehearsal passed in hosted CI in all three engines for `7cd37ae`.

**Follow-up** — An automated scan cannot judge everything. A screen reader and keyboard review by a person is still worthwhile. Deploying to a real staging server needs a runner and settings from the owner.

### 2026-12-23 · Containers without root

**Status** — Completed

**Goal** — Limit what an attacker could do after breaking into the app, and clear the two SonarCloud findings about root.

**Changes** — The backend image now runs as `www-data` and the frontend image as `node`, in both the development and release versions. In the release images, application code is read-only to the running app. Only storage, caches and the Next.js build folder can be written. The API no longer changes file ownership at startup. It stops and names the first file it cannot write. On Linux, `APP_UID` runs the containers as the owner of the checkout, and CI sets it. Laravel still listens on port 80 in its container.

**Files** — backend/Dockerfile, frontend/Dockerfile, frontend/.dockerignore, start-container.sh, php-fpm-e2e.conf (new), the main, demo and staging rehearsal Compose files, ci.yml, test-e2e.sh, test-jobboard-recovery.sh, README.md, backend/README.md

**Found while testing** — Old test folders left by root containers made 17 backend tests fail. One ownership fix cleared them, and the README explains it. The recovery drill could not restore a folder's mode as a regular user, so the restore step alone runs as root.

**Verification** — Backend 284 passed with 1 optional benchmark skipped. All 14 MySQL race tests and the recovery drill passed as user 1001, with the code in a Docker volume to match Linux. The staging release stack passed its API, worker and scheduler checks on both release images, and the API could read and delete a file the worker made. The development stack started without permission errors on Windows, and the frontend development server also ran as user 1001. Chromium browser tests ran on the frontend release image in parts, because the full run passed the local time limit: 61 of 62 passed, two of them only after a rerun on fresh data. The saved-jobs comparison test is intermittent. It passed one of two isolated runs as the new user and both runs as root. See the follow-up.

**Local limits** — MySQL took two minutes to start on this machine's busy disk, longer than its health check allows, so the test databases ran in memory. The race tests time out when the code is read through the Windows folder mount.

**Git** — `633702c`

**Follow-up** — The Playwright test image still runs as root. It is never deployed. The intermittent test is fixed in the next entry.

### 2026-12-23 · Lost bookmarks and unreliable browser tests

**Status** — Completed

**Goal** — Fix two tests that each failed one of the two hosted runs on `d753cc0`.

**Changes** — Saving several jobs quickly could make a saved job look unsaved, because each reply replaced the whole list and an older reply could arrive last. A save made while the list was loading could be lost the same way. Each reply now updates only its own job, a failed save undoes only itself, and a save waits for a list that is still loading. The admin layout test now waits for charts to redraw after a resize before it checks for sideways scrolling. Frontend images skip package install scripts, which SonarCloud reported.

**Files** — savedJobsStore.ts, savedJobsStore.test.ts, 01-locale-theme.visual.spec.ts, frontend/Dockerfile, dev-start.sh

**Verification** — Three new unit tests fail without the fix. All 978 frontend unit tests, type checking and lint on the changed files pass. Both browser specs passed six times in a row on fresh data. Both frontend images build and start.

## 2026-12-23 · Batch N · Release safety, current runtimes and interface polish

Work is on `jobboard/batch-n`, ordered from smallest to largest. Backend checks run from a copy of the code in a Docker volume, which is far faster than the Windows folder mount.

### 2026-12-23 · N01 · Review and merge pull request 1

**Status** — Completed

**Goal** — Get Batches A to M into `main` so later work arrives in small pull requests.

**Changes** — Merged as `f96b54a` with a merge commit, because this log refers to individual commits. The outdated description was rewritten first. A new test calls every admin route as a guest, a jobseeker and an employer, and fails if a route added later forgets its role check.

**Files** — AdminRouteAccessTest

**Verification** — Every hosted check passed on `704ed8c`. The review covered secrets, destructive migrations, SQL built from user input, unescaped HTML, public routes and workflow permissions. It did not read all 920 files line by line.

### 2026-12-23 · N03 · Dependency updates

**Status** — Completed, starts once merged

**Goal** — Hear about updates early, and stop builds from changing without a commit.

**Changes** — Dependabot checks PHP and npm packages, Docker images and GitHub Actions every Monday. Small updates arrive together and major versions separately. Mailpit is pinned to 1.35.0 instead of `latest`.

**Files** — .github/dependabot.yml, the main, staging rehearsal and staging release Compose files

**Follow-up** — GitHub only reads this file from `main`, so errors in it would show up after the merge. The Playwright image must match the npm package version, so update both together.

### 2026-12-23 · N04 · PostgreSQL in CI

**Status** — Completed, first hosted run pending

**Goal** — Notice when a change works on SQLite and MySQL but not on PostgreSQL.

**Changes** — A new job rolls every migration back and forward on PostgreSQL 16, then runs the backend suite. The staging gate waits for it.

**Files** — ci.yml, RecruitingWorkspaceRetryTest

**Verification** — The first local run failed one test. The test left committed rows behind, which the in-memory SQLite database hides. It now cleans up. PostgreSQL: 284 passed, 4 skipped. SQLite: 287 passed, 1 skipped.

### 2026-12-23 · N05 · Coverage in SonarCloud

**Status** — Ready, waiting for the owner to turn it on

**Goal** — Show real coverage instead of 0%.

**Changes** — A CI job measures backend coverage, reuses the frontend report and sends both to SonarCloud. It is off until the token and settings in the [README](../README.md#test-coverage-in-sonarcloud) are in place, because only the account owner can create them.

**Files** — ci.yml, sonar-project.properties, README.md

**Verification** — The backend report lists 410 files with the paths SonarCloud expects. The upload itself has not run.

### 2026-12-23 · N02 · English and Thai fonts

**Status** — Completed

**Goal** — Use one deliberate font per language. Geist was loaded but Arial overrode it, and Thai text used whatever font the device had.

**Changes** — English uses Geist. Geist has no Thai characters, so Thai text falls through to Noto Sans Thai. Both fonts are served by the site itself.

**Files** — layout.tsx, globals.css, 01-locale-theme.visual.spec.ts, six role entry baselines

**Verification** — `tsc` and ESLint passed. The production build passed the role entry and language tests in Chromium for all three roles, and the language test now checks which font loaded. English and Thai job lists were checked by eye, with Thai also at phone width: no vowels or tone marks were cut off. The six baselines were regenerated because the font changed.

### 2026-12-23 · N06 · Supported Node and MySQL versions

**Status** — Completed

**Goal** — Leave Node 20 and MySQL 8.0, which stopped getting security fixes in April 2026.

**Changes** — Node 24 (supported until April 2028) and MySQL 8.4 (until April 2032) are used in every image, Compose file and CI job.

**Files** — all Compose files with MySQL, frontend/Dockerfile, ci.yml, package.json, package-lock.json, sonar-quality.ps1, README files

**Verification** — MySQL 8.4: full backend suite 284 passed, 4 skipped, and 14 race tests passed. A database created on 8.0.46 was opened by 8.4.13, which upgraded it in about 20 seconds; row counts for users, listings, applications and migrations stayed the same. Node 24: types, lint, 978 unit tests, the production build and the browser suite.

**Follow-up** — Existing local databases upgrade on the next start. MySQL cannot go back to 8.0 afterwards, so take a copy first if the data matters.

### 2026-12-23 · N07 · Error alerts in Slack

**Status** — Completed

**Goal** — Prove that error alerts arrive. They had only been checked against a fake logger.

**Changes** — A test sends real web requests to a local stand-in for Slack. It exposed two problems in Laravel's Slack sender: no time limit with up to five attempts, sent while the visitor waits, and no check of Slack's reply, so a wrong address failed silently. Alerts now get one attempt of up to three seconds, and a failure is noted in the container log without the secret address. The backend README has a command that sends a test alert.

**Files** — SlackAlertHandler, logging.php, AlertDeliveryTest, slack-stand-in.php, backend/README.md

**Verification** — A server error and a failed job each arrive without private details. Warnings stay out. With a revoked address or a hanging Slack, the visitor still gets the normal error page in under five seconds.

**Follow-up** — Not tested against the real Slack, which needs the owner's webhook address.

### 2026-12-23 · N08 · Faster workload plans

**Status** — Completed

**Goal** — Apply a workload plan without separate database work for each application.

**Changes** — The plan already locks and checks everything it changes, so assignments, history and activity are now written in batches. The records stay the same.

**Files** — WorkloadRebalance, both repositories and their interfaces, QueryCountTest

**Verification** — Applying a plan takes the same number of queries for 2 and 20 applications. The previous code went from 25 to 169. Full backend suite: 292 passed, 1 skipped. MySQL 8.4 race tests: 14 passed.

### 2026-12-24 · N09 · Loading skeletons

**Status** — Completed

**Goal** — Show the shape of a page while it loads, everywhere, in one style.

**Changes** — One shared component draws cards, table rows or form fields. It replaces the loading text and the separate skeletons on the jobseeker, employer and admin pages. Screen readers hear one message, and nothing moves for people who turned motion off. Text stays where existing content is only being refreshed. The public job list has a loading page. Job and company pages do not, because they could then no longer answer "404 not found" for a closed job; their links show that the next page is on its way instead.

**Files** — LoadingSkeleton, LinkPendingLabel, jobs/(search)/loading.tsx, about 35 pages and panels, loading-skeletons.spec.ts

**Verification** — Types, lint and unit tests passed. A browser test holds back the data on five pages across the three roles and checks that the skeleton appears, stays still with reduced motion and then disappears.

**Later fix** — The hidden label could make the applicant pipeline scroll sideways on a phone while it loaded. The label now stays inside its column, and the browser test holds the loading state to check it. A race test that failed between midnight and 11:00 Bangkok time no longer depends on the time of day.

### 2026-12-24 · N10 · Smaller pages and controllers

**Status** — Completed

**Goal** — Make the largest files easier to read and change, without changing what they do.

**Changes** — The job application controller became four: applications, drafts, offers and hiring reports. Five large pages and the application form moved their cards, tables, filters and dialogs into components of their own feature. Every API address, protection and activity name is the same.

| File | Lines before | Lines after |
| --- | --- | --- |
| JobApplicationController | 462 | 276 |
| Admin dashboard | 778 | 163 |
| Jobseeker browse | 537 | 363 |
| Application form | 532 | 476 |
| Jobseeker applications | 474 | 372 |
| Employer interviews | 468 | 264 |
| Employer jobs | 456 | 314 |

**Verification** — A comparison of all 197 routes before and after showed no difference. Full backend and frontend unit suites passed. All 68 browser tests that apply here passed, including six screenshot comparisons.

**Follow-up** — The application form is still long because its autosave steps depend on each other.

### 2026-12-24 · N11 · Release practice

**Status** — Completed

**Goal** — Prove that a release and its rollback work before there is a server.

**Changes** — `bash scripts/practise-release.sh` builds the real release images, keeps them in an image store on the PC and runs the real deployment script: a first release on an empty server, an update, a broken update and a manual rollback. CI runs the same command, and a real release waits for it.

- The first release could never pass, because the final check signs in and a new database has no accounts. The script now creates that test account first.
- A mistyped image name stopped the running application. It is now refused before anything changes.
- A second script creates the server settings with new random secrets and refuses to write where Git could commit them.
- The [server checklist](SERVER_CHECKLIST.md) lists what a real server needs.

**Files** — practise-release.sh, create-staging-settings.sh, deploy-jobboard-staging.sh, console.php, StagingCandidateTest, ci.yml, README.md, SERVER_CHECKLIST.md

**Verification** — The whole practice passed on Windows with Docker Desktop, in about 12 minutes on a busy PC. Each release passed the API, worker, scheduler and browser sign-in checks. The broken version was refused and the previous one came back by itself. The images that really ran were compared with the expected ones after every step. The first database setup took 90 seconds there, so the health check now allows three minutes; that setting was changed after the practice.

**Follow-up** — CI passed the whole practice on Linux in both runs of pull request 2, including the longer health check. HTTPS and real email can only be tested on a server.

### 2026-12-24 · N12 · Two-factor sign-in

**Status** — Completed

**Goal** — Protect admin and employer accounts when a password leaks.

**Changes** — Admins and employers can turn on a second step in Account settings. Sign-in then also needs a six-digit code from an authenticator app, or one of eight recovery codes. It is optional, so existing accounts work as before. No package was added.

- A code works once, also when two requests arrive together.
- Ten wrong codes in 15 minutes block further codes for that account.
- The secret is encrypted and recovery codes are stored as hashes.
- An operator can reset it with `php artisan auth:reset-two-factor` for someone who lost everything.

**Files** — TwoFactorAuthentication, TimeBasedCode, TwoFactorController, LoginUser, a new table, TwoFactorSettings, LoginForm, openapi.json, English and Thai text, two-factor.spec.ts

**Verification** — Codes match the six published RFC 6238 test values. Backend suite: 313 passed, 1 skipped. Frontend: 1,007 passed. Browser: an employer turns it on, signs in with a code and turns it off with a recovery code. On MySQL 8.4, two sign-ins with the same recovery code at the same moment gave one success and one refusal.

**Follow-up** — Setup shows a key to type or a link to open on a phone. A QR code to scan needs a small package, which is the owner's choice. Turning it on does not sign out other open sessions.

## 2026-12-24 · Batch O · Sign-in protection, backups, sharing and an installable app

### 2026-12-24 · O01 · Outdated log and backlog text

**Status** — Completed

**Goal** — Keep the task log and backlog true after two merged batches.

**Changes** — Batches M and N now appear at the top of the log. The N11 entry records that CI passed the release practice. Old measurements keep the versions they were taken on.

**Files** — TASK_LOG.md, NEXT_TASKS.md

**Verification** — Checked against the merged pull requests and the CI results of pull request 2.

**Follow-up** — The README pages are being rewritten separately, so this task leaves them alone.

### 2026-12-24 · O02 · robots.txt

**Status** — Completed

**Goal** — Send search engines to public jobs and keep them out of private pages.

**Changes** — `/robots.txt` allows the job pages, skips the account areas, password pages and API, and points to the sitemap. The address comes from `JOB_BOARD_SITE_URL` when the page is requested.

**Files** — robots.ts, publicCatalog.test.tsx

**Verification** — A unit test checks six public and five private addresses.

**Follow-up** — Search engines choose to follow this file. Sign-in and permissions are what protect the pages.

### 2026-12-25 · O03 · First dependency updates

**Status** — Completed

**Goal** — Bring in the updates that Dependabot proposed, without breaking the project.

**Changes** — Next.js 16.5.3, React 19.3.1, Vitest 5, Playwright 1.66.1, form and chart packages, Laravel packages and GitHub actions are updated. Two proposals wait: MySQL 26.7, because a database upgrade cannot be undone, and Node 26. Dependabot no longer proposes major versions of these two images.

- The development container crashed on start with the new Next.js, because it could not write `AGENTS.md`. The image no longer contains that file.
- Browser tests on Windows could not save downloads with the new Chromium. The `test-results` folder now stays inside the container, and the report still holds every picture and video.
- The new Chromium draws letters slightly differently, so six comparison pictures were refreshed. With the previous browser version the same site still matched the old pictures.
- The accessibility check of the notification panel now looks at the panel only. It used to flag buttons that the panel covered.

**Files** — package.json, composer.json, dependabot.yml, ci.yml, docker-compose.yml, .dockerignore, next.config.ts, Dockerfile.e2e, wcag-accessibility.spec.ts, role entry pictures

**Verification** — Type check, lint, production build, `npm audit` and `composer audit` passed. The complete backend, frontend and browser runs are recorded with O10.

**Follow-up** — `spatie/laravel-permission` appears to be unused. Removing it needs a decision by the owner.

### 2026-12-25 · O04 · Share a job

**Status** — Completed

**Goal** — Let people send a job to a friend, with a picture in the chat.

**Changes** — Job pages have a **Share this job** button. Phones open their own share menu, and other browsers copy the link. Chats show a picture with the job title and company, in English or Thai. The server draws it with fonts stored in the project, so nothing is fetched from other sites.

**Files** — ShareJobButton.tsx, opengraph-image.tsx, sharePictureText.ts, build-preview-font.py, frontend/assets, both job pages

**Verification** — Unit tests cover sharing, copying and Thai letters with stacked marks. A browser test copies the link, opens it as a guest and loads the picture.

**Follow-up** — `JOB_BOARD_SITE_URL` must hold the public address, or chats cannot load the picture.

### 2026-12-25 · O05 · Security headers

**Status** — Completed

**Goal** — Limit what an attacker can do with an injected script or a fake frame around the site.

**Changes** — Every page has a content security policy with a new code on each load, so only the site's own scripts run. Pages cannot be placed in a frame on another site. The API sends its own strict headers.

**Files** — securityHeaders.ts, proxy.ts, next.config.ts, SetSecurityHeaders.php, bootstrap/app.php

**Verification** — Browser tests open guest, candidate, employer and admin pages without a blocked script and show that an injected script does not run. API tests check the headers on success and error answers.

**Follow-up** — Styles may still be written inline, because charts and progress bars need it.

### 2026-12-25 · O06 · Two-factor sign-in for admins

**Status** — Completed

**Goal** — Make sure a leaked password alone never opens the admin area.

**Changes** — An admin without two-factor sign-in sees only the setup screen, and the API refuses everything else with 403. After setup the admin area opens at once. `REQUIRE_ADMIN_TWO_FACTOR=false` turns the rule off for development and tests.

**Files** — EnsureAdminTwoFactor.php, TwoFactorAuthentication.php, UserResource.php, config/auth.php, DashboardRoleGuard.tsx, TwoFactorSettings.tsx

**Verification** — API tests try every admin route before and after setup. A browser test shows the setup screen in place of the dashboard.

**Follow-up** — The demo admin is asked to set it up too. Add `REQUIRE_ADMIN_TWO_FACTOR=false` to `backend/.env.docker` to avoid that on a development computer.

### 2026-12-25 · O07 · Where you're signed in

**Status** — Completed

**Goal** — Let people find and end a sign-in they forgot or do not recognise.

**Changes** — Account settings link to a page with each browser, system, address and last activity. People can sign out one device or all others. Changing the password or turning on two-factor sign-in now also signs out the other devices.

**Files** — UserSessions.php, SessionController.php, sessions/page.tsx, AccountSettingsDialog.tsx, openapi.json

**Verification** — API tests cover other accounts, expired sessions and the current device. A browser test signs out a second browser, which then has to sign in again.

**Follow-up** — The page shows the network address without a place name, because a lookup would send it to another company.

### 2026-12-25 · O09 · Employer account closure

**Status** — Completed

**Goal** — Let employers leave without abandoning applicants or keeping personal data.

**Changes** — Employers can close their account in Account settings, after a summary, their password and a confirmation.

- Closing waits until every applicant has an answer and every new hire has finished onboarding.
- Published jobs close, the team loses access, and work in other teams is handed back.
- Applicants keep their applications and messages. They see the company name, not the person's name.
- Private notes, interview feedback, templates, the talent pool and the company profile are deleted.

**Files** — EloquentEmployerAccountClosure.php, ClosedAccount.php, EmployerAccountClosureController.php, AccountClosure.tsx, openapi.json

**Verification** — Five API tests cover the conditions, the deleted and kept data, and another team's work. The lock order test passed on MySQL. A browser test closes a new employer account and cannot sign in again.

**Follow-up** — The list of what stays and what goes follows the existing rules for candidates. The owner should confirm it, with legal advice before real use.

### 2026-12-25 · O11 · Statistics about closed employer accounts

**Status** — Completed

**Goal** — Learn why employers leave without keeping their personal data.

**Changes** — Closing an employer account adds its numbers to a total for the month and the chosen reason.

- The totals cover team size, interview scores, the talent pool, templates and drafts. They hold no name, email or account number.
- Employers can say why they leave, or skip the question. The page tells them that totals are kept.
- The admin dashboard and its CSV file show the last six months.
- Closed accounts no longer count as employers, jobseekers or users on the dashboard. Closed employers have their own number.

**Files** — EmployerClosureTotals.php, EmployerClosureReason.php, EloquentEmployerAccountClosure.php, EloquentAdminDashboardRepository.php, AdminEmployerClosures.tsx, AccountClosure.tsx, openapi.json

**Verification** — API tests passed on SQLite (359), PostgreSQL (356) and MySQL (18 race tests). One of them lets four employers close at the same moment. All 1,050 website tests passed. The browser suite passed 87 of 88 on the first run. WebKit once sent a sign-in without its CSRF header, because the page could not read the new cookie yet. The same tests then passed in 16 of 16 WebKit runs, and that sign-in code did not change here.

**Later fix** — SonarCloud flagged the keyboard focus on the scrolling table. Each month is now a list entry that fits every screen, so nothing scrolls sideways. The admin, picture and accessibility browser tests passed.

**Follow-up** — In a month with one closure, an admin can still work out whose numbers they are, because the closed account keeps its company name and date. Accounts closed before this change are counted, but have no totals.

### 2026-12-25 · O10 · Installable app with notifications

**Status** — Completed

**Goal** — Let people keep the site on their phone and hear about news when it is closed.

**Changes** — Browsers offer to install the site, with its own icon and a page for when there is no connection. Under **Notifications**, each device can turn notifications on. They follow the existing preferences and quiet hours. The message itself carries no text, so the push services never see it. Signing out, ending a sign-in or changing the password turns them off for the account's devices. No new package was needed.

**Files** — manifest.ts, sw.js, offline.html, OfflineSupport.tsx, DeviceNotifications.tsx, PushReminders.php, SendPushReminder.php, PushSubscriptionController.php, openapi.json

**Verification** — API tests check the signature, the four allowed push services and removed devices. A browser test loads the offline page and shows a test push with the newest notification. A push through the real services of Google, Apple and Mozilla was not tried, because it needs a public HTTPS address.

**Follow-up** — Notifications stay hidden until the server has `PUSH_PRIVATE_KEY`. `create-staging-settings.sh` now creates one. For an existing server, run `php artisan push:key`.

### 2026-12-25 · O08 · Automatic daily backups

**Status** — Completed

**Goal** — Have a recent copy that is known to work, without anybody remembering to make it.

**Changes** — A staging release now also starts a `backup` container. Every day it copies the database and the private files, restores the copy into a separate temporary database, and then deletes copies older than 14 days. A failed backup is tried again every hour, and the container turns unhealthy when the last good copy is over 26 hours old. A problem with backups warns during a release but does not stop it.

The staging website now also knows its public address. Shared links and the sitemap pointed to `localhost` there. MySQL gets more time for its first start on a slow disk.

**Files** — backup.sh, docker-compose.staging-release.yml, deploy-jobboard-staging.sh, practise-release.sh, ci.yml, SERVER_CHECKLIST.md, backend/README.md

**Verification** — A test restored a deleted row with Thai text, refused a damaged copy and a wrong password, and kept other files in the folder. `practise-release.sh` deletes every account during a practice release and brings them back from a backup. The restore steps in the backend README were followed on that release, including a private file.

**Follow-up** — Copies on the same server do not survive the loss of that server. The owner has to choose a second place for them.

### 2026-12-25 · Batch O · Final checks

**Status** — Completed

| Check | Result |
| --- | --- |
| Backend on SQLite | 357 passed, 1 skipped |
| Backend on PostgreSQL | 354 passed, 4 skipped |
| Lock order and races on MySQL | 17 passed |
| Frontend | 1,045 passed, 94.6% of lines covered |
| Chromium | 79 passed, 1 skipped. The skipped test needs a staging site |
| Firefox and WebKit | 4 passed in each |
| Practice release | Passed, with backup, data loss, restore, update and both rollbacks |
| Formatting, lint, types, workflow check, `npm audit` | Passed |

### 2026-12-25 · Batch O · Failed checks on pull request 14

**Status** — Completed

**Goal** — Make the browser tests and the SonarCloud check pass on GitHub.

**Changes** — The two tests of the installable app failed because GitHub tested the development site, which has no service worker. Earlier local runs used the production build. The browser tests now always use the production build, as visitors do.

The interview test failed in one of two runs. It filled in the form within a quarter of a second after searching, and the delayed search then reloaded the list and emptied the form. The test now waits for the search. A person cannot type that fast, so the page did not change.

SonarCloud reported an `http://` address in a test that checks such addresses are refused. The test now makes it from the accepted address.

The faster production build then exposed one more problem. The admin charts draw themselves for about two seconds, and the picture was taken before they finished. The picture tests now ask for reduced motion, which makes the charts appear at once.

The applicant pipeline test then failed in one of two runs for the same reason as the interview test. The search arrived after the test had chosen a stage and cleared the choice. That test and the admin user search now wait too. All other tests that type into a delayed search were checked and already wait, or use a page that clears old results at once.

**Files** — docker-compose.yml, interview-scheduling.spec.ts, applicant-pipeline.spec.ts, admin-dashboard.spec.ts, PushRemindersTest.php, 00-role-entry.visual.spec.ts, 01-locale-theme.visual.spec.ts

**Verification** — The full browser suite ran with the new website command: 79 passed on Chromium and 4 each on Firefox and WebKit. One test was skipped, because it needs a staging site. The 20 push notification tests, formatting, lint and types passed. After the chart fix, the role pictures matched in 30 of 30 runs and the three language and theme tests passed. A measurement showed the charts redrawing 115 times over 1.9 seconds before the fix and once after it. With the search arriving in the middle of the steps, the old interview test failed at two of six delays and the old pipeline test in three of three runs. The new ones passed every time. The full suite also passed against a site whose searches wait two seconds.

## 2026-12-26 · Batch P · Smaller pages, measured speed and activity statistics

The numbers before and after are in the [Batch P report](BATCH_P_PERFORMANCE.md).

### 2026-12-26 · P01 · Measure first

**Status** — Completed

**Goal** — Know the size of each page and answer and the speed of the API before changing anything.

**Changes** — `npm run weigh` prints what a first visit to nine pages downloads. `scripts/measure-latency.sh` times API requests against 10,000 synthetic jobs in a separate project that is removed afterwards.

**Files** — page-weight.mjs, page-weight-limits.json, measure-latency.sh, compose.benchmark.yml, Site.php, site.js, site.json

**Verification** — Both ran before any other change. The first timing overlapped with a build and was discarded.

### 2026-12-26 · P02 · Smaller pictures

**Status** — Completed

**Changes** — The three README screenshots went from 371 KB to 154 KB and four app icons from 28 KB to 14 KB. The notification badge was already small and did not change.

**Verification** — Visible pixels of the icons differ by at most 3 of 255. The pictures were compared by pixel values, and one part of the admin screenshot side by side.

### 2026-12-26 · P03 and P04 · Company logos

**Status** — Completed

**Goal** — A logo could be 1 MB, is shown at 80 pixels at most, and was downloaded again on every view.

**Changes** — Uploads become WebP pictures of at most 320 × 320 pixels. Transparency and the direction of photos are kept, and hidden photo details such as the location are removed. Animated WebP is refused. Browsers keep a logo and ask whether it changed, so an unchanged logo is not sent again, and the logo of a suspended employer still disappears at once. The PHP image gained the GD and EXIF extensions.

**Files** — Dockerfile, CompanyLogoImages.php, CompanyProfileController.php, EloquentCompanyProfileRepository.php, console.php, CompanyLogoImagesTest.php

**Follow-up** — Run `php artisan logos:shrink` once on each existing installation to convert the stored logos.

### 2026-12-26 · P05 · Only the visitor's language

**Status** — Completed

**Changes** — English pages no longer download the Thai texts. Thai pages load them as a separate file that is requested early. The font for code is no longer loaded in advance. If the Thai file cannot be downloaded, the page stays usable in English.

**Files** — thaiMessages.ts, thaiMessages.browser.ts, jobSearchMessages.ts, JobSearchLanguageProvider.tsx, layout.tsx, package.json

### 2026-12-26 · P06 · Faster job search

**Status** — Completed

**Changes** — Most of the time went into rebuilding the lists of locations and categories for the filters on every search. They are now kept for up to a minute and renewed when a job changes. The search also stopped reading the long job description, which the list does not show. The API compresses its answers.

**Files** — EloquentJobListingRepository.php, JobRecommendations.php, nginx.conf, JobSearchCostTest.php

### 2026-12-26 · P07 · Page size limits in CI

**Status** — Completed

**Changes** — CI fails when a page passes its limit, which is about 5% above its size today. Speed is not checked in CI, because shared computers vary too much.

**Files** — ci.yml, page-weight-limits.json

### 2026-12-26 · P08 · Count activity without a log

**Status** — Completed

**Goal** — See how the site is used without recording what each person did.

**Changes** — The database gained daily totals of active accounts and job views, and one last active date per account. Jobseekers who turned off view history are left out, and closing an account removes the date. The download of a jobseeker's own data includes it.

**Decision** — The plan named only the date and the job views as new storage. A date per account cannot tell how many accounts were active on an earlier day, so a table with one number per day and role was added. It holds nothing about a person.

**Files** — 2026_12_26_000001_create_activity_totals.php, ActivityCounters.php, RecordDailyActivity.php, ResumeExistingSession.php, JobViewController.php, GuestJobView.tsx, ActivityStatisticsTest.php

**Verification** — The browser suite caught a mistake before it was committed. Counting a guest's view started a session, so visitors got a session cookie and a row in the sessions table. Counting now uses a session only when the visitor already has one. A new API test failed before the fix and passes after it.

### 2026-12-26 · P09 · Activity page for admins

**Status** — Completed

**Changes** — **Activity** shows twelve numbers for jobseekers and employers next to the period before, a chart per day or week, a table and a CSV download, for up to 366 days. In the user directory, **Activity** opens the last active date and the number of jobs or applications of one account. Every opening is written to the audit log.

**Files** — ActivityReports.php, ActivityReportController.php, ViewAccountActivity.php, AdminActivity.tsx, ActivityChart.tsx, AdminAccountActivity.tsx, activityReport.ts, openapi.json

### 2026-12-26 · P10 · Statistics for employers and jobseekers

**Status** — Completed

**Changes** — Recruitment analytics lists views, applications and the rate between them for each job. Jobseekers find **My activity** on their applications page: how many employers replied, how long that took, and the interviews, offers and hires that followed.

**Limits** — People who turned off view history can still apply, so the rate can be slightly too high. Someone who looks as a guest and then signs in counts twice.

**Files** — JobViews.tsx, ActivitySummary.tsx, activity-statistics.spec.ts

### 2026-12-26 · Batch P · Final checks

**Status** — Completed

| Check | Result |
| --- | --- |
| Backend on SQLite | 383 passed, 1 skipped |
| Backend on PostgreSQL | 380 passed, 4 skipped |
| Lock order and races on MySQL | 18 passed |
| Frontend | 1,070 passed, 94.5% of lines covered |
| Chromium | 81 passed, 1 skipped. The skipped test needs a staging site |
| Firefox and WebKit | 4 passed in each |
| Page size limits | Passed on 9 pages in both languages |
| Formatting, lint, types, build, workflow check, `npm audit` | Passed |

The two reference pictures of the admin dashboard were replaced. They differ from the old ones only in the new **Activity** link of the menu.

**Follow-up** — An existing installation needs a new backend image for GD, `php artisan migrate`, and then `php artisan logos:shrink` once.

## 2026-12-26 · Batch Q · Fresher jobs, easier search and safer backups

Works on top of Batch P on the local branch `jobboard/batch-q`.

### 2026-12-26 · Q01 · Dependencies

**Status** — Completed

**Changes** — zustand is 5.1.1, as Dependabot proposed in pull request 15. `spatie/laravel-permission` is gone, because roles are a column on the account and nothing used the package. A migration drops its empty tables.

**Files** — composer.json, package.json, 2026_12_26_000002_drop_permission_tables.php

### 2026-12-26 · Q02 · README pictures

**Status** — Completed

**Changes** — The three old pictures showed private browser tabs and bookmarks. The README now shows the reference pictures of the browser tests, which hold demo data and stay current.

**Limits** — The old pictures are still in the public Git history. Removing them there needs a rewrite of the history, which the owner has to decide.

**Files** — frontend/README.md, frontend/public/UI

### 2026-12-26 · Q03 · Sign-in on Safari

**Status** — Completed

**Goal** — Signing in on Safari sometimes answered with error 419 after a quick click.

**Root cause** — A trace showed that Safari sent the new cookies with the sign-in, but not the `X-XSRF-TOKEN` header. Its scripts could not read the new cookie yet at that moment.

**Changes** — After asking for a new token, the client waits until scripts can read it, for at most one second.

**Files** — apiClient.ts, csrfCookie.test.ts

### 2026-12-26 · Q04 · Is this job still open?

**Status** — Completed

**Changes** — After 30 days without a closing date, the employer is asked whether the job is still open. The answers are to keep it open for 30 more days, to set a closing date or to close it. After 14 days without an answer, only the employer list shows **May be out of date**. Nothing closes automatically.

**Limits** — The question appears in the app by default. The email follows the job deadline preference, which is off by default.

**Files** — JobListing.php, KeepJobListingOpen.php, DeadlineReminders.php, EmployerJobsTable.tsx, OpenListingCheckTest.php

### 2026-12-26 · Q05 · Backups at another place

**Status** — Completed

**Goal** — Keep the data when the whole server is lost.

**Changes** — The backup container can encrypt every backup and send it to a storage service with the S3 protocol. `copies` lists them and `fetch` brings one back after a test restore. The release practice deletes the accounts and the backups on the server and recovers both, with a stand-in storage service that checks every signature.

**Limits** — Not tried with a real storage service yet. One backup can be at most 5 GB. Losing `BACKUP_COPY_PASSWORD` makes the copies useless.

**Files** — backup.sh, practice-storage.php, practise-release.sh

### 2026-12-26 · Q06 · Similar jobs

**Status** — Completed

**Changes** — Both job pages list up to four open jobs of the same category. The same location counts most, then a salary range that overlaps.

**Files** — ListSimilarJobListings.php, SimilarJobs.tsx, SimilarJobsTest.php

### 2026-12-26 · Q07 · Follow a company

**Status** — Completed

**Changes** — Jobseekers can follow a company on its page and hear about its new jobs, with at most one message per company and day. A guest who presses the button signs in and comes back to the company. The list is part of the data download and is deleted when the account closes.

**Files** — CompanyFollowController.php, NotifyCompanyFollowers.php, FollowCompanyButton.tsx, CompanyFollowTest.php

### 2026-12-26 · Q08 · Import jobs from a file

**Status** — Completed

**Changes** — An employer uploads a CSV file with up to 100 jobs and sees every row with what to correct. When all rows are right, they are saved together as drafts. Files from Excel in Thailand work, including the Thai Windows encoding, semicolons and Thai years. Rows with the title and location of an open job or draft get a warning.

**Files** — JobListingCsv.php, JobListingImportController.php, JobListingImport.tsx, JobListingImportTest.php

### 2026-12-26 · Q09 · Salary information

**Status** — Completed

**Changes** — A public page shows the median salary and the range that half of the jobs fall in, by category and location. A group needs 5 jobs from 3 companies, and no company may have more than half of them.

**Decision** — The page shows the middle half instead of the lowest and highest salary, because those two would come from one job each.

**Files** — SalaryInsights.php, jobs/salaries/page.tsx, SalaryInsightsTest.php

### 2026-12-26 · Q10 · Forgiving search

**Status** — Completed

**Changes** — A keyword that finds nothing is tried once more with typing mistakes corrected, Thai words separated and the location included. The page says which spelling it used.

**Decision** — Only a search without results gets a second look, so an ordinary search is as precise and as fast as before.

**Verification** — With 10,000 jobs, a search with a keyword took 81 ms (77 ms in Batch P, within the variation between runs). With a typing mistake it took 123 ms.

**Files** — JobKeywords.php, ThaiText.php, SearchJobListings.php, ForgivingSearchTest.php

### 2026-12-26 · Batch Q · Final checks

**Status** — Completed

| Check | Result |
| --- | --- |
| Backend on SQLite | 431 passed, 1 skipped |
| Backend on PostgreSQL | 428 passed, 4 skipped |
| Lock order and races on MySQL | 18 passed |
| Frontend | 1,103 passed, 94.6% of lines covered |
| Chromium | 82 passed, 1 skipped. The skipped test needs a staging site |
| Firefox and WebKit | 4 passed in each |
| Release practice with an encrypted copy | Passed |
| Page size limits | Passed on 10 pages in both languages |
| Formatting, lint, types, build, workflow check, package audits | Passed |

The two reference pictures of the employer page were replaced. They differ from the old ones only in the new **Import jobs from a file** button.

**Follow-up** — An existing installation needs `composer install` or a new backend image, `npm install`, and `php artisan migrate`.

## 2026-12-26 · Batch R · Profiles that jobseekers can share

Built on `jobboard/batch-q`, on top of Batch Q.

### 2026-12-26 · R01 · Choose who can see a career profile

**Status** — Completed

**Goal** — Jobseekers could fill in a career profile, but nobody else could find it. They now decide whether others may.

**Changes** — The career profile page has three choices: private, employers only and all users. A jobseeker can also pick one saved resume to share. The new **People** page lists the profiles shared with the signed-in account and searches names, skills and experience, in Thai too. Account settings link to the choice, and the data download includes it.

**Privacy** — Every existing profile stays private. Shared profiles leave out the email address. Visitors and accounts without a verified email address see nothing, and a hidden profile looks the same as one that does not exist. A resume can be downloaded only after its virus scan. Closing or suspending an account hides the profile.

**Decision** — "Employers only" covers every employer account with a verified email address, because the site does not check companies. The page says so, and warns about phone numbers and addresses inside a resume.

**Files** — EloquentSharedProfileRepository.php, SharedProfileController.php, 2026_12_26_000005_share_career_profiles.php, ProfileSharingForm.tsx, PeopleDirectory.tsx, PersonProfile.tsx, SharedProfilesTest.php, people.test.tsx, shared-profiles.spec.ts

### 2026-12-26 · R02 · Employers write to jobseekers

**Status** — Completed

**Changes** — An employer opens a shared profile, picks one of their open jobs and writes up to 500 characters. The jobseeker gets a notification that links to the job, and an email when they turned those on under **Job deadlines, followed companies, invitations, consent and follow-ups**.

**Limits** — One message per person and job, 30 an hour per account, and none to someone who already applied for the job. Making the profile private also stops messages that still wait in the queue. Jobseekers cannot reply to the message or block a single employer yet.

**Files** — EmployerMessage.php, WriteToPerson.tsx

### 2026-12-26 · R03 · Dark sign-in page

**Status** — Completed

**Cause** — The sign-in and registration pages had a fixed light background (`#f6f7f4`), so it stayed almost white around the dark form. Their error boxes had fixed colors as well.

**Changes** — Both pages use the same background and error colors as the rest of the site.

**Files** — LoginForm.tsx, RegisterForm.tsx, AdminMetricCard.tsx

### 2026-12-26 · Batch R · Final checks

**Status** — Completed

| Check | Result |
| --- | --- |
| Backend on SQLite | 447 passed, 1 skipped |
| Backend on PostgreSQL | 444 passed, 4 skipped |
| Lock order and races on MySQL | 18 passed |
| Frontend | 1,122 passed |
| Browser suite | 92 passed, 1 skipped. The skipped test needs a staging site |
| WCAG A and AA, light and dark | Passed, with the empty People page. The page of one person is not in this check |
| New migration, undone and repeated on SQLite | Passed |
| Page size limits | Passed on 10 pages in both languages |
| Formatting, lint, types, build | Passed |

**Also fixed** — `KeepJobListingOpen` from Q04 read the system time directly instead of the shared clock. Its test failed after 10:00 Bangkok time and passed before.

**After the push** — The browser suite failed once in CI. `finding-jobs.spec.ts` could not find the company description when an earlier test had already filled it. The local run had split these tests into separate parts. The test now looks for the text box by its role, and passes after the tests that fill the same field.

The desktop reference pictures of all three roles were replaced because of the new menu item.

**Follow-up** — An existing installation needs `php artisan migrate`.

## 2026-12-26 · Batch S · Online resume

Built on `jobboard/batch-q`, on top of Batch R.

### 2026-12-26 · S01 to S07 · One window for each part of the resume

**Status** — Completed

**Goal** — The career profile was one form with three fields. Jobseekers now build a full resume on the same page, one part at a time.

**Changes** — The page shows a card for each part. A pencil opens the saved content, and **+ Add** opens an empty form. Long forms are split into what must be filled in, what is recommended and what is optional. The title and the buttons stay in place while the fields scroll. Only an existing entry can be deleted.

| Task | Content |
| --- | --- |
| S01 | Thai and English name, phone number, LINE ID, province, portfolio link, and a picture in its own window |
| S02 | Up to two career goals, ready-made or written by the jobseeker, and an introduction |
| S03 | Position, company, months, "I still work here", type, field, province, duties and achievements |
| S04 | Qualification, school, faculty, major, year, grade and activities |
| S05 | 15 skills with five optional levels, 8 languages with four abilities, and 10 test scores |
| S06 | Field, up to five provinces, a salary range or "negotiable", job types and start |
| S07 | Certificates, activities, training and awards. The type comes first and decides the fields |

**Storage** — One JSON column still holds the profile. Old profiles open in the new page: their text becomes the introduction, and their skills have no level. Each window saves only its own part, and a lock on the owner's row keeps two windows from overwriting each other.

**Picture** — The browser cuts out the middle square and shrinks it before the upload. The server stores a WebP file of up to 320 pixels, which drops hidden data such as the place where the photo was taken. The picture is private like the profile, and closing the account deletes it.

**Left out on purpose** — Birth date, weight, height and nationality.

**Files** — OnlineResume.php, ThaiProvinces.php, SaveOnlineResumeRequest.php, CareerProfileController.php, EloquentCareerProfileRepository.php, 2026_12_27_000001_add_photo_to_career_profiles.php, ResumeEditor.tsx, SectionForms.tsx, EntryForms.tsx, PhotoForm.tsx, OnlineResumeTest.php, onlineResume.test.tsx, career-profiles.spec.ts

### 2026-12-26 · S08 · Preview, PDF and connections

**Status** — Completed

**Changes** — The preview has Thai or English headings, and the owner decides whether contact details and the desired job are on it. **People** shows the picture, latest job, province and the whole resume, and its search reads all shown parts. An application offers each part separately. The desired job adds to the recommendations and matches provinces in both languages. The data download has the whole resume and the picture.

**Privacy** — Phone number, LINE ID and expected salary never appear on People. An application has them only when the jobseeker ticks them. The browser sends the names of the ticked parts, and the server copies their content.

**Limit** — The PDF comes from the print window of the browser, where the jobseeker chooses "Save as PDF". The server does not make PDF files. The jobseeker's own words are not translated.

**API** — `PUT /jobseeker/career-profile` is gone. `/jobseeker/online-resume` replaces it.

**Files** — ResumePreview.tsx, ResumeDetails.tsx, PersonProfile.tsx, PeopleDirectory.tsx, CareerProfileSelection.tsx, StoreJobApplicationRequest.php, JobRecommendations.php, globals.css

### 2026-12-26 · Batch S · Final checks

**Status** — Completed

| Check | Result |
| --- | --- |
| Backend on SQLite | 468 passed, 1 skipped |
| Backend on PostgreSQL | 465 passed, 4 skipped |
| Lock order and races on MySQL | 18 passed |
| Frontend | 1,163 passed |
| Browser suite | Chromium 86 passed, Firefox 75 passed, WebKit 75 passed. Not run: the staging site test, and the two installable app tests in Firefox and WebKit |
| Page size limits | Passed on 10 pages in both languages. The resume pages are not in this check |
| Formatting, lint, types, build | Passed |

**Found by the browser test** — The picture was first sent as JSON, so the server never received it. The unit tests had passed. The request now says that it is a file upload.

**Follow-up** — An existing installation needs `php artisan migrate`.
