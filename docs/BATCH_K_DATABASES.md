# Batch K database portability

## Recommendation

Keep MySQL 8.0.46 as the development default and retain PostgreSQL 16.16 as an isolated test option. At one million invitations PostgreSQL reduced the first inbox read from 16.33 s to 1.35 s. The median was close at 8.53 ms for MySQL and 8.97 ms for PostgreSQL. PostgreSQL also had a faster pool median and a lower HTTP p95 in the million-row run. MySQL had the lower HTTP p95 in the 100k run.

The most important counterexample is candidate name search in the 10k mixed workspace. With the 1M workspace present the median was 682.79 ms on PostgreSQL and 84.70 ms on MySQL. With the 100k workspace it was 44.33 ms and 40.68 ms respectively. The skills index does not cover a name search. Profile join order and workspace selectivity with actual execution plans before considering a switch.

PostgreSQL used more data volume space at both sizes. The observed cold read benefit warrants further testing against production-like traffic and storage. A switch would also require validating recommendation ranking costs, Unicode behavior, data transfer and recovery, concurrent writes and trigger maintenance.

## Initial audit

At `f0e8c20`, local development used MySQL 8.0 and Pest forced in-memory SQLite. Laravel already declared a pgsql connection. The PHP image lacked pdo_pgsql. No conversion of existing data or switch of the default engine is planned.

| Area | Dependency to address |
| --- | --- |
| Infrastructure | Compose, PDO, Redis version installation and database-specific test isolation |
| Schema | Check migrations, down methods, generated identifier lengths, JSON types and foreign keys on a fresh server |
| Invitation and pool reads | MySQL join order and index hints, case-sensitive PostgreSQL LIKE, time and JSON expressions |
| Analytics | TIMESTAMPDIFF or SQLite julianday for elapsed time. Admin monthly grouping already has a PostgreSQL branch |
| Recommendations | MySQL-specific preselection with a portable scoring fallback |
| Incremental totals | MySQL trigger SQL, revision table, transaction snapshot and driver guard |
| Test and benchmark tooling | Forced SQLite configuration, MySQL-only seed SQL, EXPLAIN output, database guard and load runner |

The REST contracts and domain repository interfaces do not require an engine switch.

## Local verification · 16 December 2026

MySQL 8.0 is still the development default. PostgreSQL 16 is an optional test target. The overlay runs both empty servers in RAM on a private network with no published ports. Neither runner copies, exports or converts development data.

| Verification | Result |
| --- | --- |
| PHP image | Built the updated Dockerfile and verified pdo_mysql, pdo_pgsql and pdo_sqlite |
| Schema | 94 migrations applied, rolled back and reapplied on both engines. A populated PostgreSQL profile retained its skills through JSONB rollback and reapplication |
| MySQL and PostgreSQL | 253 tests and 5,231 assertions passed per engine, 3 skipped per engine |
| SQLite | 255 passed in the default run, 256 passed with the recommendation benchmark enabled |
| Architecture and formatting | 2 architecture tests passed with 1,052 assertions, full Pint check passed |
| SonarQube | Local gate passed on d554e30 against f0e8c20. Overall coverage 94.6%, new coverage 91.4%, zero new violations, zero new duplication, zero reported bugs or vulnerabilities. Coverage included 256 backend tests and 968 frontend tests |
| Database guards | Unknown test host rejected before migration, both Compose configurations validated |
| Cache | Installed and removed the PostgreSQL triggers. Confirmed a cascading withdrawal for membership 10,000 bumps part 2, and suspending the employer advances the global revision |
| Query plans | With sequential scans disabled, PostgreSQL could use the skills GIN and the nulls-last B-tree. This only demonstrates eligibility |

Two tests deliberately replay DDL inside a SQLite transaction. Both server runs skip them and the opt-in recommendation stress test. Both server runs use the checked-in shell script on archived source and dependencies in isolated backend-test containers. The outer PowerShell wrapper was syntax checked. SQLite and the default application database remain separate.

### Reproduce

Use PowerShell 7.2+, Docker Compose with overlay support, and installed backend Composer dependencies. Run from the repository root. Build the backend test image before benchmarking so it has both PDO drivers.

```powershell
./scripts/test-databases.ps1
docker compose --profile test build backend-test
foreach ($engine in 'mysql','pgsql') {
    foreach ($size in 100000,1000000) {
        ./scripts/benchmark-invitations.ps1 -Engine $engine -Size $size -Runs 30
    }
}
```

The benchmark writes scale, mutation, HTTP and resource logs under `output/batch-k/<project>/`. Add `-Analyze` to execute instrumented plans. Benchmarks here ran against the same PHP image with a local override extracting code and Composer dependencies inside the container to avoid Windows file sharing overhead.

### Operational requirements

- PostgreSQL needs pg_trgm installed or permission to create it. The migration rewrites the application profile column as JSONB, which can change key ordering and collapse duplicate keys. Budget for a table lock, index creation and extra write cost. Rollback restores JSON, retaining the shared extension. A database backup is needed to recover byte-for-byte originals.
- Search uses case-insensitive substring matching. Collation and Unicode behavior can still differ. MySQL retains the optimized recommendation candidate query. PostgreSQL uses the portable fallback, whose performance is outside this inbox comparison.
- Leave `INVITATION_STATISTICS` disabled until Redis is configured, the version triggers are installed and the database is verified. Pause writers during changes. On PostgreSQL apply [the install script](../backend/database/invitation-versions.pgsql.sql) with psql and `ON_ERROR_STOP=1`. Disable the flag before [uninstalling](../backend/database/drop-invitation-versions.pgsql.sql). For MySQL use [the Batch J instructions](BATCH_J_PERFORMANCE.md).
- PostgreSQL now uses repeatable read only for the top-level inbox read transaction. Applying it to all sessions caused concurrent Sanctum token updates to fail. The initial PostgreSQL runs failed 4 of 276 requests at 100k and 9 of 274 at 1M. PostgreSQL logs identified concurrent updates to personal_access_tokens. Final reruns retained the same shared token workload and zero-failure thresholds.
- Exercise changes to business rules against both trigger implementations. A missed invalidation can expose stale totals. The benchmark checks decision, rollback, expiry without a write, consent, conversion, closure, restoration and cursor equivalence. No production conversion, restore drill or failover was performed.

## Measurements

Each independent project held a 100k or 1M all-pending workspace, a 10k mixed workspace and a 1k control. Each controller case ran 30 times. The first inbox read fills Redis. Medians and p95 include the first sample. This is an application cache miss with recently seeded database pages. With 30 iterations p99 would just select the maximum.

### Controller times in milliseconds

| Engine and workspace | Inbox first | Inbox median | Inbox p95 | Pending page 2 median | Pool median |
| --- | --- | --- | --- | --- | --- |
| MySQL 10k mixed | 59.19 | 5.88 | 10.24 | 42.81 | 5.58 |
| MySQL 100k | 589.45 | 6.67 | 8.84 | 6.72 | 22.35 |
| PostgreSQL 10k mixed | 39.94 | 8.3 | 13.15 | 28.73 | 6.11 |
| PostgreSQL 100k | 205.51 | 9.07 | 17.63 | 7.24 | 14.84 |
| MySQL 1M | 16334.7 | 8.53 | 11.77 | 11.21 | 216.14 |
| PostgreSQL 1M | 1350.61 | 8.97 | 14.97 | 7.65 | 38.59 |

The 10k rows come from the 100k projects. The mixed workspace includes expired invitations and multiple statuses. ID allocation differs by engine, so these mixtures are approximate. The pool uses a separate count path. Its cost can grow even with cached inbox totals.

| Project | Page 4001 offset ms | Cursor ms | First read after decision ms |
| --- | --- | --- | --- |
| MySQL 100k | 247.81 | 32.95 | 58.84 |
| PostgreSQL 100k | 201.11 | 13.95 | 39.17 |
| MySQL 1M | 372.63 | 8.13 | 157.51 |
| PostgreSQL 1M | 127.37 | 17.49 | 95.95 |

These single comparisons verified identical pages and one aggregate query for the affected membership range. They are not percentile estimates.

### Authenticated HTTP

Four k6 clients alternated the first inbox page and the second pending page for 20 seconds with 250 ms pauses. Every response had to return HTTP 200, the requested page, 20 rows and the expected pending total. All 1087 requests passed across the four final runs.

| Project | Requests | Median ms | p95 ms | p99 ms |
| --- | --- | --- | --- | --- |
| MySQL 100k | 288 | 22.84 | 38.61 | 342.38 |
| PostgreSQL 100k | 268 | 41.83 | 75.93 | 312.36 |
| MySQL 1M | 259 | 48.77 | 117.63 | 325.54 |
| PostgreSQL 1M | 272 | 40.76 | 53.01 | 301.24 |

### Local resources

| Project | Migration and seed seconds | DB container memory | Data mount MiB |
| --- | --- | --- | --- |
| MySQL 100k | 11.1 | 914.5MiB | 381.8 |
| PostgreSQL 100k | 19.8 | 589MiB | 448.4 |
| MySQL 1M | 108.8 | 1.861GiB | 1365.9 |
| PostgreSQL 1M | 186.1 | 2.157GiB | 2047.8 |

Memory and tmpfs use are end-of-run snapshots. Memory can include tmpfs pages, so the columns overlap. The data mount includes engine files and logs. Seed time includes the extra workspaces and PostgreSQL ANALYZE. Engines ran sequentially on a shared Docker Desktop host with other activity including verification. No CPU isolation, production disk, steady-state soak or saturation test. Treat latency and memory differences as observations from these runs.

## Edited 29 files

The scanner transport test moved from Feature to Unit to avoid forking with an active database transaction. The list counts the rename once.

- [README.md](../README.md)
- [backend/Dockerfile](../backend/Dockerfile)
- [backend/app/Http/Controllers/Api/JobListingTemplateController.php](../backend/app/Http/Controllers/Api/JobListingTemplateController.php)
- [backend/app/Http/Controllers/Api/NotificationController.php](../backend/app/Http/Controllers/Api/NotificationController.php)
- [backend/app/Http/Controllers/Api/RecruiterFilterController.php](../backend/app/Http/Controllers/Api/RecruiterFilterController.php)
- [backend/app/Http/Controllers/Api/TalentPoolController.php](../backend/app/Http/Controllers/Api/TalentPoolController.php)
- [backend/app/Http/Controllers/Api/TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php)
- [backend/app/Infrastructure/Persistence/Eloquent/EloquentApplicationMessageRepository.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentApplicationMessageRepository.php)
- [backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingRepository.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingRepository.php)
- [backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php](../backend/app/Infrastructure/Persistence/Eloquent/InvitationStatistics.php)
- [backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php](../backend/app/Infrastructure/Persistence/Eloquent/RecruitmentAnalytics.php)
- [backend/database/drop-invitation-versions.pgsql.sql](../backend/database/drop-invitation-versions.pgsql.sql)
- [backend/database/invitation-versions.pgsql.sql](../backend/database/invitation-versions.pgsql.sql)
- [backend/database/migrations/2026_12_16_000005_postgres_search_indexes.php](../backend/database/migrations/2026_12_16_000005_postgres_search_indexes.php)
- [backend/tests/Benchmarks/BenchmarkBoot.php](../backend/tests/Benchmarks/BenchmarkBoot.php)
- [backend/tests/Benchmarks/Recruiting.php](../backend/tests/Benchmarks/Recruiting.php)
- [backend/tests/Benchmarks/Scale.php](../backend/tests/Benchmarks/Scale.php)
- [backend/tests/Benchmarks/Timings.php](../backend/tests/Benchmarks/Timings.php)
- [backend/tests/Feature/ReleaseRecoveryTest.php](../backend/tests/Feature/ReleaseRecoveryTest.php)
- [backend/tests/Feature/ScreeningQuestionsApiTest.php](../backend/tests/Feature/ScreeningQuestionsApiTest.php)
- [backend/tests/Unit/ScannerTransportTest.php](../backend/tests/Unit/ScannerTransportTest.php)
- [backend/tests/database-check.sh](../backend/tests/database-check.sh)
- [compose.benchmark.pgsql.yml](../compose.benchmark.pgsql.yml)
- [compose.database-tests.yml](../compose.database-tests.yml)
- [docs/BATCH_K_DATABASES.md](../docs/BATCH_K_DATABASES.md)
- [docs/NEXT_TASKS.md](../docs/NEXT_TASKS.md)
- [docs/TASK_LOG.md](../docs/TASK_LOG.md)
- [scripts/benchmark-invitations.ps1](../scripts/benchmark-invitations.ps1)
- [scripts/test-databases.ps1](../scripts/test-databases.ps1)
