# JobBoard · Batch C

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
