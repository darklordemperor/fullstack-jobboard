# JobBoard backlog

## Batch S

Requested 26 December 2026 · An online resume filled in through pop-up windows. Completed locally on 26 December 2026. See the [task log](TASK_LOG.md).

| Order | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | S01 | Personal details and a profile picture | Complete |
| 2 | S02 | Introduction with up to two career goals | Complete |
| 3 | S03 | Work experience | Complete |
| 4 | S04 | Education | Complete |
| 5 | S05 | Skills with levels, languages and test scores | Complete |
| 6 | S06 | Desired job, places and salary | Complete |
| 7 | S07 | Certificates, activities, training and awards | Complete |
| 8 | S08 | Preview, PDF, People, search and applications | Complete |

**Left out on purpose** — Birth date, weight, height and nationality, personality tests and photo albums. Phone number, LINE ID and expected salary never appear on People.

## Batch R

Requested 26 December 2026 · Profiles that jobseekers can share. Completed locally on 26 December 2026. See the [task log](TASK_LOG.md).

| Order | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | R01 | Let jobseekers show their career profile and one resume to nobody, employers only or all users | Complete |
| 2 | R02 | Let employers write to those jobseekers about an open job | Complete |
| 3 | R03 | Use the dark theme on the sign-in and registration pages | Complete |

**Privacy limits** — Every profile stays private until its owner changes it. Shared profiles never include the email address, and visitors who are not signed in cannot open them. "Employers only" covers every employer account with a verified email address, because the site does not check companies.

## Batch Q

Proposed 26 December 2026 · Fresher jobs, easier search and safer backups. Completed locally on 26 December 2026. See the [task log](TASK_LOG.md).

| Order | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | Q01 | Update zustand (Dependabot pull request 15) and remove the unused permission package | Complete |
| 2 | Q02 | Remove README pictures that showed private browser tabs | Complete |
| 3 | Q03 | Fix sign-in on Safari, which sometimes failed after a quick click | Complete |
| 4 | Q04 | Ask employers whether old listings are still open | Complete |
| 5 | Q05 | Encrypted copies of the backups at another place | Complete |
| 6 | Q06 | Similar jobs under a job | Complete |
| 7 | Q07 | Follow a company and hear about its new jobs | Complete |
| 8 | Q08 | Import jobs from a CSV file | Complete |
| 9 | Q09 | Salary information by category and location | Complete |
| 10 | Q10 | Search that forgives typing mistakes and separates Thai words | Complete |

## Batch P

Proposed 26 December 2026 · Smaller pages, measured speed and activity statistics. Pushed to `jobboard/batch-p` on 26 December 2026, not merged. See the [report](BATCH_P_PERFORMANCE.md) and the [task log](TASK_LOG.md).

| Order | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | P01 | Measure page size, API payload size and latency before any change | Complete |
| 2 | P02 | Compress the app icons and the README screenshots | Complete |
| 3 | P03 | Resize and compress company logos on upload, and convert the stored ones | Complete |
| 4 | P04 | Let browsers reuse a company logo until it changes | Complete |
| 5 | P05 | Send only the visitor's language instead of every translation | Complete |
| 6 | P06 | Keep the location and category lists of job search for a minute, read only the needed columns, and compress JSON at the API | Complete |
| 7 | P07 | Fail CI when a page grows past its size limit, and publish the before and after report | Complete |
| 8 | P08 | Count daily activity without keeping a log of what each person did | Complete |
| 9 | P09 | Admin page for jobseeker and employer activity, with dates and CSV | Complete |
| 10 | P10 | Job views and view-to-application rate for employers, and an activity summary for jobseekers | Complete |

**First measurements** — Taken on 26 December from an existing production build of 24 December with a stand-in API. P01 repeats them on the current code. The sign-in page loads about 286 KB of compressed JavaScript and the job search page about 243 KB. The translations take 31 KB of a compressed script. Re-encoding cut the three README screenshots from 371 KB to 154 KB and four icons from 28 KB to 13 KB. A generated 2048 × 2048 logo went from 353 KB to 4 KB as a 320-pixel WebP.

**Image plan** — Logos can be 1 MB and 2048 × 2048 pixels, are shown at 56 to 80 pixels and are downloaded again on every view because of `no-store`. P03 needs the GD extension in the PHP image. P04 uses an ETag with `no-cache`, so the logo of a suspended employer still disappears at once.

**Latency plan** — k6 reports P50, P95 and P99 for job search, job detail, a company page, a logo, the admin dashboard and employer analytics, with 10,000 synthetic listings in an isolated MySQL database. CI checks sizes only, because timings on shared runners vary too much.

**Activity plan** — Totals per day and role cover sign-ups, active accounts, job views, saved jobs, applications, published jobs, first replies, interviews, offers and hires. Existing tables supply what they already record. New storage is one last-active date per account, daily view totals per job, and daily numbers of active accounts per role. Jobseekers who turned off view history are not counted.

**Privacy limits** — An admin can open one account and see its last active date and numbers of jobs or applications. The page never shows which jobs a person viewed or searched for, and opening it is written to the audit log. Employers see totals for their own jobs, never the names of viewers. Closing an account clears its last active date.

## Batch O

Merged 26 December 2026 in pull request 14 · Sign-in protection, backups, sharing and an installable app. Ordered from smallest to largest. See the [task log](TASK_LOG.md) for progress.

| Order | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | O01 | Correct the task log and backlog where they describe older versions | Complete |
| 2 | O02 | Add `robots.txt` so search engines skip private pages | Complete |
| 3 | O03 | Review and test the first Dependabot updates | Complete |
| 4 | O04 | Share a job from its page, with a preview picture in chats | Complete |
| 5 | O05 | Security headers on every page | Complete |
| 6 | O06 | Require two-factor sign-in for admins | Complete |
| 7 | O07 | A page that lists where you are signed in and ends other sessions | Complete |
| 8 | O08 | Automatic daily backups with cleanup and a test restore | Complete |
| 9 | O09 | Employer account closure | Complete |
| 10 | O10 | Installable phone app with notifications | Complete |
| 11 | O11 | Keep nameless monthly totals about closed employer accounts | Complete |

**On hold** — Deploy to a real server. This needs a server, a domain and email settings.

## Batch N

Merged 24 December 2026 in pull request 2 · Release safety, current runtimes and interface polish. Ordered from smallest to largest. See the [task log](TASK_LOG.md) for progress.

| Order | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | N01 | Review and merge pull request 1 | Complete · `f96b54a` |
| 2 | N02 | Show Geist for English and Noto Sans Thai for Thai on every page | Complete |
| 3 | N03 | Automate dependency updates and pin Docker images that use `latest` | Complete |
| 4 | N04 | Run the backend suite on PostgreSQL in CI | Complete |
| 5 | N05 | Send test coverage to SonarCloud | Ready · owner setup needed |
| 6 | N06 | Move from Node 20 and MySQL 8.0 to supported versions | Complete |
| 7 | N07 | Prove error alerts are delivered, using a local stand-in for Slack | Complete |
| 8 | N08 | Apply workload plans in batches instead of one application at a time | Complete |
| 9 | N09 | One shared set of loading skeletons, used on every page that loads data | Complete |
| 10 | N10 | Split the largest pages and controllers | Complete |
| 11 | N11 | Practise the full release on a PC and in CI, including automatic rollback | Complete |
| 12 | N12 | Two-factor sign-in for admins and employers | Complete |

**On hold** — Deploy to a real server. This needs a server, a domain and email settings. N11 prepares everything else.

## Batch M

Started 23 December 2026 · Reliability, structure and release readiness. See the [task log](TASK_LOG.md) for progress.

| Phase | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | M01 | Push the branch and get hosted CI passing | Complete |
| 1 | M02 | Take user and application locks in one order across account closure and interviews | Complete · `a35c293` |
| 1 | M03 | Prevent duplicate recruiter notes with a client key | Complete · `6862069` |
| 2 | M04 | Detect lazy loading outside production, bound list query counts and batch workload queries | Complete · `61e627a` |
| 2 | M05 | Verify Batch L in Firefox and WebKit, rehearse staging and audit accessibility | Complete · `aee18ea`, `d2f909d` |
| 2 | M06 | Report server errors, failed jobs, slow queries and deadlock retries | Complete · `5a35a40` |
| 3 | M07 | Enforce module boundaries and break the JobApplications and Interviews cycle | Complete · `7fb11e0` |
| 3 | M08 | Move database access out of controllers | Complete · `7cd37ae` |
| 3 | M09 | Reduce the cold invitation inbox read at one million rows | Complete · `b87d011` |
| 1 | M10 | Refresh the architecture reference and fix the recruiting rounds rollback on SQLite | Complete · `6471a03`, `a7a714b` |

## Batch L

**Batch L · 10 of 10 tasks completed locally · 17 December 2026** — [Language, themes and responsive layouts](BATCH_L_UI.md).

| Phase | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | L01 | Remove technical labels and redundant totals | Complete · `cb87787` |
| 1 | L02 | Restore message contrast | Complete · `2022f6a` |
| 1 | L03 | Show only the active language on the toggle | Complete · `b319b4e` |
| 2 | L04 | Translate jobseeker profile, résumé and interview controls | Complete · `39aabc3` |
| 2 | L05 | Translate recruiter and admin interfaces | Complete · `7c5aff6` |
| 2 | L06 | Add System, Light and Dark preferences | Complete · `831f236` |
| 3 | L07 | Compact the account header and mobile tabs | Complete · `cea84e4` |
| 3 | L08 | Put search filters and matching jobs first | Complete · `b805849` |
| 3 | L09 | Compact status controls and clarify empty states | Complete · `cba0c08` |
| 4 | L10 | Check layouts, language changes and visual baselines | Complete · `1790f4b` |

## Batch K

**Batch K · 10 of 10 tasks completed locally · 16 December 2026** — [Database compatibility and benchmarks](BATCH_K_DATABASES.md). MySQL remains the development default. PostgreSQL runs in an isolated test environment.

| Phase | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | K01 | Audit MySQL dependencies | Complete · `098d97d` |
| 1 | K02 | Isolate PostgreSQL 16 in Compose | Complete · `77e5226` |
| 1 | K03 | Enable PDO and configure Laravel | Complete · `1ed6a97` |
| 2 | K04 | Verify migration compatibility and rollback | Complete · `3f4654d` |
| 2 | K05 | Separate driver-specific queries | Complete · `3d1b843` |
| 2 | K06 | Optimize PostgreSQL indexes and JSONB | Complete · `09c0e2e` |
| 3 | K07 | Support PostgreSQL cache invalidation | Complete · `aaf18ac` |
| 3 | K08 | Run both database test suites | Complete · `768f04e` |
| 4 | K09 | Benchmark 10k, 100k and 1M rows | Complete · `94d0e12` and `d554e30` |
| 4 | K10 | Compare results, resources and maintenance | Complete · [Report](BATCH_K_DATABASES.md) |

## Batch J

16 December 2026 · All ten tasks complete locally. [Performance report and deployment prerequisites](BATCH_J_PERFORMANCE.md). Cold-cache rebuilds remain above target.

| Phase | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | J01 | Inspect actual MySQL plans | Complete · `9aa4870` |
| 1 | J02 | Separate aggregate and page timings | Complete · `03db530` |
| 1 | J03 | Record P50, P95 and P99 over repeated reads | Complete · `d9dfa2a` |
| 2 | J04 | Model multiple employers and mixed traffic | Complete · `69fb185` |
| 2 | J05 | Add invitation cursor pagination | Complete · `7c32a6a` |
| 2 | J06 | Optimize status aggregation | Complete · `a5a1271` |
| 3 | J07 | Cache totals in Redis with transactional invalidation | Complete · `4b3586d` |
| 3 | J08 | Refresh invitation statistics incrementally | Complete · `d2e7dd2` |
| 4 | J09 | Exercise concurrent HTTP requests using k6 | Complete · `f3b660f` |
| 4 | J10 | Benchmark one million invitations | Complete · `15376c8` |

## Batch I

Updated 16 December 2026 · **10 of 10 complete locally** · [Task log](TASK_LOG.md#batch-i-progress) · [Release report](BATCH_I_RELEASE.md)

| Phase | Task | Scope | Status |
| --- | --- | --- | --- |
| 1 | I01 | Remove individual invitation filters and reset pagination | Complete · `788bbfc` |
| 1 | I02 | Restore archived scorecard templates with version history intact | Complete · `e65fda1` |
| 1 | I03 | Refresh invitation status, counts and pagination at expiry | Complete · `121ef20` |
| 2 | I04 | Remind candidates within 48 hours of invitation expiry | Complete · `f5a1f52` |
| 2 | I05 | Save, rename, delete and reuse recruiter filter presets across devices with workspace isolation | Complete · `592be49` |
| 2 | I06 | Compare scorecard template versions, highlight changed criteria and restore a prior version | Complete · `54e0780` |
| 2 | I07 | Add private candidate follow-ups with priorities, due dates, reminders and completion tracking | Complete · `366441e` |
| 3 | I08 | Record assignment changes and stage ownership for historical SLA reports and CSV exports. Flag missing history. | Complete · `9f77402` |
| 3 | I09 | Optimize invitation counts and pagination. Benchmark filtered and unfiltered reads and concurrent updates. | Complete · `c2f8161` |
| 4 | I10 | Run clean installs, regression tests, migration rollback, API drift, browser suites and the full SonarQube gate. Record hosted CI and staging results when authorized and configured. | Complete · `b377c5b` |

### Batch I targets

- **I09** — Compare medians with the [Batch H workload](BATCH_H_RELEASE.md#recruiting-workload). Aim for invitation reads of at most 50 ms at 10,000 records and 400 ms at 100,000, plus pool reads of at most 80 ms at 100,000.
- **I10** — Compare against the pre-batch commit `022c2ff`. Aim for at least 96.5% PHP statement coverage, 94% frontend line coverage, 90% frontend branch coverage and 94% overall SonarQube coverage. Target at most 1.3% duplication, three A ratings, zero bugs, vulnerabilities or new violations, and a passing gate.

The 100k inbox still needs work. The final unfiltered median was 478.35 ms. Keep exact totals and consistent pagination under concurrent decisions in future optimizations.

## Batch H

All ten tasks completed locally. See the [release report](BATCH_H_RELEASE.md) for measurements and outstanding external checks.

## Batch C

Proposed on 2026-12-12 after `31c9191`. These ten tasks are ordered by estimated effort. See the [progress log](TASK_LOG.md) for current status. All ten tasks are complete locally.

## Phase A · Small improvements

### C01 · Completed · Protect unsaved bookmark notes

In [BookmarkNotes](../frontend/src/features/jobs/presentation/components/BookmarkNotes.tsx), filtering a note out of the list removes its form. Preserve edits while switching filters and warn before discarding them.

**Done when** — A candidate can type a note, change priority filters, return, and save the original draft. A failed save also preserves the text.

### C02 · Completed · Make recruiter assignment reasons readable

The [assignment service](../backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php) combines a reason, recruiter ID, and active count into a string. Return a reason code and separate fields so the workday page can display a recruiter name and localized explanation.

**Done when** — English and Thai views explain selection, full capacity, and unavailability. Existing records still display correctly.

### C03 · Completed · Align digest previews with actual scheduling

Compare [the preview](../frontend/src/features/jobs/presentation/components/DigestSchedule.tsx) with [the scheduler](../backend/app/Domain/JobListings/Entities/SavedJobSearch.php). The preview moves to tomorrow after the requested time, but the scheduler can still consider an unsent search due today.

**Done when** — Shared test cases cover missed times, a digest already sent today, weekly intervals, instant delivery, and a time-zone change. The UI explains when a search is already due.

## Phase B · Candidate tools

### C04 · Completed · Add calendar filters and event links

Extend [the calendar](../frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx) with filters for jobs, interviews, and offers. Let candidates open the associated detail page directly.

**Done when** — Both views honor the filters, inaccessible records cannot be opened, and candidates can export just the selected events.

### C05 · Completed · Give candidates control over viewing history

Add a profile setting to pause and resume [recent job tracking](../backend/app/Infrastructure/Persistence/Eloquent/CandidateOrganizer.php). Keep clearing history a separate action.

**Done when** — The API honors the preference across devices. Pausing creates no new entries, resuming records new visits, and clearing affects only the signed-in candidate.

### C06 · Completed · Include organizer data in export and account closure

Review private notes, priorities, recent views, dismissed recommendations, and deferred notification metadata. Define which data is exported, deleted, or retained and explain it in the account settings.

**Dependency** — The candidate download and closure prerequisites were reviewed and committed separately before C06.

**Done when** — Two-account tests prove isolation, exports include the agreed fields, and closure clears the agreed records without allowing delayed notifications to reappear.

## Phase C · Operational reliability

### C07 · Completed · Track deferred notification outcomes

Extend [quiet-hours processing](../backend/app/Infrastructure/Notifications/QuietHours.php) to distinguish pending, processed, suppressed, and failed attempts. Recheck the recipient’s current settings before dispatch.

**Done when** — A preference change during a delay is honored, failed jobs are visible, and replaying an attempt cannot duplicate a successful notification. Show delivery confirmation only when supported by provider evidence.

### C08 · Completed · Rebalance existing recruiter workloads

The [assignment service](../backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php) handles unassigned applications. Add an owner-only preview for redistributing already assigned work when a recruiter goes on leave or reaches capacity.

**Done when** — The preview shows proposed moves and reasons. Applying it rechecks availability, permissions, and concurrent changes, respects manual exclusions, and records each move.

## Phase D · Scale and reporting

### C09 · Completed · Benchmark recommendations with MySQL and Redis

Extend [the scale test](../backend/tests/Feature/RecommendationScaleTest.php) to exercise the MySQL query path, shared Redis cache, and a real queue worker on isolated data.

**Done when** — Record repeated cold and warm timings at 10,000 and 100,000 listings, median and 95th percentile latency, query counts, and peak memory. Confirm ranking parity, refresh deduplication, and removal of closed or hidden jobs.

### C10 · Completed · Add hiring funnel drill-downs

Extend [recruitment analytics](../backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php) so employers can open the applications behind a stage, recruiter, or source metric and filter by listing.

**Done when** — Paginated details, summary counts, and CSV exports reconcile for the selected period. Workspace permissions apply to every request, and switching workspaces clears the prior results.

## Batch D · 2026-12-12 to 2026-12-13

[Implementation and verification](TASK_LOG.md)

- [x] D01 · Navigate calendar months and remember the view
- [x] D02 · Remove individual hiring filters and label CSV exports
- [x] D03 · Explain and confirm proposed workload moves
- [x] D04 · Page and filter deferred notification attempts
- [x] D05 · Recover private bookmark drafts and detect stale writes
- [x] D06 · Schedule safe retries for closed-account file removal
- [x] D07 · Unify the candidate application timeline
- [x] D08 · Forecast recruiting capacity and open redistribution
- [x] D09 · Aggregate hiring metrics and paginate in SQL
- [x] D10 · Accelerate cold rankings and coordinate cache misses

## Batch E · Completed locally 2026-12-14

Implemented in order from E01 to E10. See the [task log](TASK_LOG.md#batch-e--2026-12-13) for file lists, verification, measurements and deployment notes.

### E01 · Completed · Remember calendar filters

Restore the selected event types alongside the existing display mode. Include a reset control.

**Done when** — Reopening restores the selection, reset shows all types, exports match visible events, and unavailable browser storage leaves the calendar usable.

### E02 · Completed · Clarify deferred notification times

Show scheduled, last failed and processed times separately in Bangkok time. Explain how the date filter works.

**Done when** — A notification that fails and later succeeds shows both timestamps correctly across midnight. Processing never implies confirmed delivery.

### E03 · Completed · Localize application timelines

Use the active English or Thai language for event descriptions, filters, pagination and timestamps.

**Done when** — Switching language updates all timeline labels without losing the current page or event filter. Timed events show their time zone.

### E04 · Completed · Make analytics listings searchable

Replace the full workspace listing array on every report with a searchable, paginated selector.

**Done when** — Duplicate titles are distinguishable, selected listings survive report pagination, foreign workspace listings are inaccessible, and the CSV preserves the selection.

### E05 · Completed · Open the exact timeline event

Link interview and offer events to the corresponding record, including older offers where available.

**Done when** — Two interviews and two offers on one application resolve to the correct records. Removed or inaccessible records have a clear fallback and disclose no private content.

### E06 · Completed · Resolve competing bookmark edits

Show local and server versions side by side after a conflict. Allow keeping either version or editing a merged note.

**Done when** — Two sessions can resolve a conflict without copying text manually. A third edit triggers another version check. Other unsaved bookmarks remain intact.

### E07 · Completed · Expand cross-browser workflow tests

Extend Firefox and WebKit coverage beyond the continuous hiring journey. Exercise calendar export, draft recovery, notification filters and analytics downloads alongside Chromium.

**Done when** — All three engines run the selected journeys with isolated fixtures. CI retains traces on failures and reports results per engine.

### E08 · Completed · Benchmark realistic hiring analytics

Extend the single-listing benchmark with multiple workspaces, listings, sources, recruiters, interviews and offers.

**Done when** — At 10,000 and 100,000 applications, confirm detail, summary and CSV parity against known fixture counts. Record query plans, query counts, median, p95 and memory. Address measured bottlenecks.

### E09 · Completed · Schedule future recruiter reassignments

Give owners an explicit choice between moving work immediately and scheduling it for a forecast date.

**Done when** — Owners can review and cancel pending moves. At execution, recheck permissions, existing assignments, leave and available capacity. Record skipped and successful moves and prevent duplicate execution.

### E10 · Completed · Scale multilingual recommendations

Benchmark Thai, English and mixed-language listings with broad and narrow candidate preferences. Optimize candidate selection where the current multibyte fallback passes too many rows to PHP.

**Done when** — Compare ordered results and reasons against exhaustive ranking at 10,000 and 100,000 listings. Measure cold and cached median, p95, peak memory and concurrent requests. Report whether the Batch D latency targets hold for each workload.

## Batch F · 2026-12-14

Implemented locally. The [task log](TASK_LOG.md#batch-f--2026-12-14) records checks and limits.

| Phase | Task | Scope |
| --- | --- | --- |
| 1 | F01 | Account-specific calendar preferences |
| 1 | F02 | Bookmark draft recovery |
| 1 | F03 | Offer reminders |
| 2 | F04 | Compare pending offers |
| 2 | F05 | Offer extension requests |
| 2 | F06 | Weekly application goals |
| 3 | F07 | Recover skipped reassignment plans |
| 3 | F08 | Consented talent pool |
| 4 | F09 | Combined recommendation benchmark |
| 4 | F10 | Cross-browser release verification |

## Batch G · 2026-12-14

Implementation order follows estimated size. [The task log](TASK_LOG.md#batch-g--2026-12-14) contains validation results and release limitations.

| Size | ID | Scope | Commit |
| --- | --- | --- | --- |
| Small | G02 | Explicit form actions and navigation buttons | 6f20540 |
| Small | G04 | Thai and English planning, recruiting and notifications | fb3e3aa |
| Medium | G01 | Verification link hashing and account translations | 9b04b9c |
| Medium | G03 | Coverage, isolated network tests and admin stability | aaebdbc, ae4b243, 27f732a |
| Medium | G05 | Candidate consent dashboard and export | 9c4f752 |
| Medium | G06 | Personal offer weights and benefit parsing | bffdae9, 8da8b25 |
| Medium | G07 | Invitation decisions and conversion | dfac537 |
| Large | G08 | Shared rubric templates and score history | 7ee8afb, f0f86d3 |
| Large | G09 | Hiring stage compliance and escalation | 2e2e2d9 |
| Large | G10 | [Local release verification](../scripts/verify-release.ps1) | 246e9c8 |
