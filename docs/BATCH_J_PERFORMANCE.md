# Batch J performance and scalability

16 December 2026 · [Task index](NEXT_TASKS.md#batch-j) · [Task log](TASK_LOG.md#batch-j-implementation)

The local Docker configuration and the benchmark use **MySQL 8.0**. Isolated feature tests use SQLite. This run did not change the development database, the PostgreSQL container or any hosted service.

**Updated 23 December 2026 (M09)** — Large workspaces are now rebuilt in batches and refreshed in the background. See [Rebuilding large workspaces](#rebuilding-large-workspaces). The measurements below that section are the original Batch J results.

## What changed

1. The original 100k plan aggregated all 100,000 matching rows. Over 30 reads, the inbox P50 was 486.86 ms. The aggregate SQL P50 was 481.89 ms and page SQL P50 was 2.64 ms. Component medians do not add exactly.
2. Scope aggregates to indexed memberships before joining invitations. Keep time-ordered retrieval for large pages. The optional encrypted forward cursor binds to the actor, workspace, route, filters and destination page. The URL and back button retain numbered pages. Page 4,001 returned identical items by offset and cursor in an isolated spot check (514.71 ms and 13.44 ms respectively).
3. For opt-in employer totals, MySQL triggers change version keys in the same transaction as the source write. Redis holds aggregate counts and earliest timestamps per 10,000 membership IDs for at most one hour (five minutes in Batch J). Each read checks that membership, invitation and listing deadlines still permit reuse. A decision in a single range took 53.79 ms to refresh in one 100k check, compared with 461.97 ms before partitioning. Conversions, eligibility changes and parent deletions can invalidate the whole generation.
4. Candidate requests, name, listing and date filters, nested transactions and unsupported stores use direct SQL. Status filters reuse the same employer totals. Redis failures during cache reads or writes are reported and totals come from SQL. Authorization and page rows remain live. The pool count skips the anti-join when no suspended or closed accounts exist.

## Rebuilding large workspaces

Closing a listing or suspending an employer resets the cached totals of every workspace. Before M09 the next visitor to a one-million-invitation inbox recounted everything in one query, and simultaneous visitors each repeated it.

- A workspace that is missing more than 10 ranges is rebuilt 10 ranges at a time. Each batch is saved as it finishes, so an interrupted rebuild continues where it stopped.
- One request rebuilds while others wait up to 20 seconds and reuse its result. After that they count the remaining ranges themselves.
- `invitations:warm-totals` runs every five minutes and rebuilds missing totals for workspaces with more than 10 ranges. It does nothing while the cache is turned off.

| One million invitations, MySQL 8.0 | Time |
| --- | ---: |
| Single recount query before the change | 21.5 s |
| Cold inbox read, three runs | 11.2, 14.2 and 17.8 s |
| Background refresh, three runs | 11.6, 11.6 and 29.9 s |
| Inbox read after a background refresh | 0.09 s |

The 29.9 second refresh ran straight after the benchmark had changed and restored its test rows. It did not repeat and the cause was not confirmed. The 21.5 second baseline overlapped other local work, so treat the difference as approximate. On PostgreSQL 16 with 100,000 invitations the cold read took 163 ms and the read after a refresh 6 ms.

**Remaining limit** — A visitor who arrives after a reset and before the next refresh still waits for the rebuild. Avoiding that would mean showing slightly old totals or resetting only the affected workspace.

## Measurements

Milliseconds from 30 sequential Laravel controller reads per scenario. The first observation is included. With nearest-rank percentiles and 30 samples, P99 is the maximum. The unfiltered inbox starts without matching Redis entries. Pending page two follows and reuses the same totals. The largest workspace has a single listing and pending invitations. Two additional workspaces have 10,000 and 1,000 records with varied decisions, conversions and invitation ages. The 100k and 1M tiers ran in separate isolated projects.

| Workspace and request | First | P50 | P95 | P99 |
| --- | ---: | ---: | ---: | ---: |
| 100k pool | 41.25 | 20.24 | 25.53 | 41.25 |
| 100k inbox | 561.46 | 7.20 | 9.19 | 561.46 |
| 100k pending, page two | 8.87 | 6.44 | 8.48 | 8.87 |
| 10k mixed inbox | 60.98 | 5.54 | 10.56 | 60.98 |
| 10k mixed pending, page two | 36.23 | 44.00 | 51.13 | 53.46 |
| 10k mixed name search | 88.59 | 86.66 | 119.55 | 152.22 |
| 1M pool | 212.03 | 187.55 | 241.88 | 256.08 |
| 1M inbox | 24,874.65 | 6.34 | 8.96 | 24,874.65 |
| 1M pending, page two | 9.94 | 7.55 | 9.94 | 10.40 |

All four proposed **median** targets passed (25 ms for the 100k pool, 200 ms and 250 ms for 100k inbox and pending, 500 ms for 1M inbox). **Cold reads remain above target.** The 1M first reads varied from 19.51 to 24.87 seconds with a 128 MiB InnoDB buffer pool. The slowest overlapped local analysis. Avoid extrapolating from this synthetic workload to production. Simultaneous misses can each perform a full rebuild.

A diagnostic with a 1 GiB buffer pool in disposable MySQL produced cold reads of 14.87 and 17.43 seconds. The short runs under varying local load do not establish causation. Test coordinated background rebuilds on dedicated hardware before enabling this at scale.

## HTTP load

k6 used four virtual users, four PHP CLI server workers plus the parent, a 250 ms pause, a disposable Sanctum token and alternating inbox pages for 20 seconds after warming totals. Each response was checked for authentication, row count, page and pending total. This measured a paced workload. Maximum throughput and browser rendering were outside the experiment.

| Invitations | Requests | Failed | Median | P95 | P99 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 100k | 284 | 0 | 28.40 ms | 42.92 ms | 310.26 ms |
| 1M | 292 | 0 | 22.12 ms | 33.00 ms | 43.68 ms |

## Reproduce

Use PowerShell 7.2 or later, Docker, the local backend test image and installed backend Composer dependencies. The [runner](../scripts/benchmark-invitations.ps1) creates a unique internal Compose project, seeds synthetic rows, installs the triggers there, tests changes, runs k6 and removes the disposable project. Run each command separately. The 1M MySQL data directory used about 1.4 GiB of tmpfs.

```powershell
docker compose --profile test build backend-test
./scripts/benchmark-invitations.ps1 -Size 100000 -Runs 30 -Analyze
./scripts/benchmark-invitations.ps1 -Size 1000000 -Runs 30
```

Local runs used a Compose override with archived current backend sources and the previously installed Composer vendor archive. The 100k runner and 1M stages were executed separately. The controller benchmark includes application handling and SQL. The k6 test includes HTTP and authentication. Machine-local logs are under `output/batch-j` (plans, baseline, runner, scale-million and final-million-http).

## Opt-in and rollback

The optimization is **off by default** outside these benchmarks. Keep the flag off during deployment. Use MySQL 8 with InnoDB, repeatable-read transactions, row-based replication, a stable trigger definer and a dedicated Redis cache namespace. A database administrator should review and run [the installation SQL](../backend/database/invitation-versions.sql) once with writers paused, after migrations. It installs 14 triggers and seeds range versions. Confirm the trigger count and version rows before setting `CACHE_STORE=redis` and `INVITATION_STATISTICS=true` and reloading configuration on every worker. Run a scoped comparison with live SQL and monitor cold latency, write contention and Redis errors. Table truncation and bulk restores bypass normal invalidation, and totals could stay wrong for up to an hour. Disable caching and rebuild versions before resuming such workloads.

For rollback, disable the flag and reload all workers first. With writers paused, apply [the removal SQL](../backend/database/drop-invitation-versions.sql). Other application tables remain intact. The isolated rollback and reinstall were exercised locally.

## Verification

The local SonarQube gate passed at `15376c8` against `a30c626`. Overall coverage was 94.6%, new coverage 93.5%, duplication 1.3% and new duplication 0%. Reliability, security and maintainability received A with zero bugs, vulnerabilities or new violations.

- Pest passed 256 tests (5,243 assertions). PHP statement coverage reached 96.56% (7,350/7,612).
- Vitest passed 968 tests in 75 files with 94.27% line and 90.17% branch coverage. A consent test previously dispatched duplicate toggle events and now clicks the native summary once.
- Full Pint, lint, TypeScript, API type drift and production build passed. The MySQL workload verified rollback, decisions, membership expiry, conversion, listing closure and time-based expiry.
- Browser suites, hosted CI and staging were not run for Batch J. The local development schema was unchanged.

## Changed files

Edited 26 files across Batch J.

- [README.md](../README.md)
- [InvitationCursor.php](../backend/app/Infrastructure/Persistence/Eloquent/InvitationCursor.php), moved in M08
- [backend/app/Http/Controllers/Api/TalentPoolController.php](../backend/app/Http/Controllers/Api/TalentPoolController.php)
- [backend/app/Http/Controllers/Api/TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php)
- [backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php](../backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php)
- [backend/config/cache.php](../backend/config/cache.php)
- [backend/database/drop-invitation-versions.sql](../backend/database/drop-invitation-versions.sql)
- [backend/database/invitation-versions.sql](../backend/database/invitation-versions.sql)
- [backend/resources/openapi.json](../backend/resources/openapi.json)
- [backend/tests/Benchmarks/BenchmarkBoot.php](../backend/tests/Benchmarks/BenchmarkBoot.php)
- [backend/tests/Benchmarks/HttpToken.php](../backend/tests/Benchmarks/HttpToken.php)
- [backend/tests/Benchmarks/InvitationChanges.php](../backend/tests/Benchmarks/InvitationChanges.php)
- [backend/tests/Benchmarks/Recruiting.php](../backend/tests/Benchmarks/Recruiting.php)
- [backend/tests/Benchmarks/Scale.php](../backend/tests/Benchmarks/Scale.php)
- [backend/tests/Benchmarks/Timings.php](../backend/tests/Benchmarks/Timings.php)
- [backend/tests/Benchmarks/inbox.js](../backend/tests/Benchmarks/inbox.js)
- [backend/tests/Feature/InvitationCursorTest.php](../backend/tests/Feature/InvitationCursorTest.php)
- [backend/tests/Feature/InvitationStatisticsTest.php](../backend/tests/Feature/InvitationStatisticsTest.php)
- [docs/BATCH_J_PERFORMANCE.md](../docs/BATCH_J_PERFORMANCE.md)
- [docs/NEXT_TASKS.md](../docs/NEXT_TASKS.md)
- [docs/TASK_LOG.md](../docs/TASK_LOG.md)
- [frontend/src/features/applications/presentation/components/Invitations.tsx](../frontend/src/features/applications/presentation/components/Invitations.tsx)
- [frontend/src/infrastructure/http/generated/openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts)
- [frontend/tests/batchF.test.tsx](../frontend/tests/batchF.test.tsx)
- [frontend/tests/invitations.test.tsx](../frontend/tests/invitations.test.tsx)
- [scripts/benchmark-invitations.ps1](../scripts/benchmark-invitations.ps1)
