# Batch I local release verification

16 December 2026 · [Task log](TASK_LOG.md#batch-i-progress) · [Release workflow](../scripts/verify-release.ps1)

**All local suites passed across two runs.** The [release script](../scripts/verify-release.ps1) tested `b377c5bda94892d7c3827b4553ce8e8be88186a5` against pre-batch commit `022c2ffa9648d4768df430c9f0e540579138c25b`. The following documentation commit records the results. The 100k inbox latency goal remains open. Hosted CI and staging have no verified results for this local branch.

## Coverage and quality

| Measure | Required | Batch H | Batch I |
| --- | ---: | ---: | ---: |
| PHP statements | ≥96.5% | 96.05% | 96.60% (7,266/7,522) |
| Frontend lines | ≥94% | 92.96% | 94.27% (5,158/5,471) |
| Frontend branches | ≥90% | 88.15% | 90.18% (4,678/5,187) |
| SonarQube overall coverage | ≥94% | 93.5% | 94.6% |
| Overall duplication | ≤1.3% | 1.3% | 1.3% |

The isolated SonarQube previous-version gate passed. It measured 95.2% new-code coverage, 0% new duplication and zero new violations. Reliability, security and maintainability each received A. The scanner found zero bugs and zero vulnerabilities. The baseline used the [Batch H](BATCH_H_RELEASE.md) coverage artifacts and the pre-batch source snapshot.

## Verification

- Installed Composer dependencies into a fresh container. After npm flagged a moderate advisory in transitive semver packages, updated the lockfile and ran a second clean install. npm reported zero vulnerabilities.
- Applied all migrations to isolated SQLite, rolled back all four Batch I migrations and reapplied them. The isolated MySQL benchmark also applied the new schema.
- Pest passed 253 tests with 5,226 assertions. Vitest passed 967 tests across 75 files. Full Pint, API type drift, ESLint, TypeScript and the Next.js production build passed.
- All eight release report fixtures passed. The report now checks for an explicit zero new violations alongside the coverage thresholds.
- Browser tests used isolated Compose projects, cached browser and frontend images, mounted current source and the fresh Composer dependency archive. The production build and Vitest used the clean local npm install. Staging requires a separate configured environment.

| Browser | Passed | Staging skipped |
| --- | ---: | ---: |
| Chromium | 55 | 1 |
| Firefox | 49 | 1 |
| WebKit | 49 | 1 |

The original combined run failed two Firefox cases while waiting for offer confirmation. Chromium and WebKit both passed. A fresh full Firefox run on the same commit passed all 49 local tests, including hiring through onboarding (30.6 seconds) and expiry with the confirmation open (3.3 seconds). The cause of the intermittent timeouts remains unconfirmed. No timeout or retry setting was changed. The table uses the full Firefox rerun and counts each test once.

The original failed release decision remains in `output/release/b377c5bda948-20261216-104520/readiness.json`, alongside the logs, gate response, metrics, Clover and Vitest reports. The full Firefox rerun log is `output/batch-i/firefox-recheck.log`. Its exit code is in `output/batch-i/firefox-exit.txt`.

## Recruiting workload

[Recruiting.php](../backend/tests/Benchmarks/Recruiting.php) used fresh, isolated [MySQL and Redis services](../compose.benchmark.yml) with one employer, a single listing and pending invitations. Each number is the median of three reads in milliseconds. The before run used the I08 code plus the filtered timing case. The filtered query selected the second page of pending invitations. It exercises a low-selectivity status filter. It does not predict arbitrary name searches, sparse workspaces or deep pagination.

| Query | 10k before | 10k after | 100k before | 100k after |
| --- | ---: | ---: | ---: | ---: |
| Talent pool | 13.86 | 6.02 | 113.90 | 29.51 |
| Inbox | 93.84 | 36.90 | 1,154.58 | 478.35 |
| Pending inbox, page two | 88.48 | 42.96 | 1,130.31 | 506.88 |
| Scorecard | 2.04 | 1.49 | 1.81 | 1.87 |

Both inbox cases met the 50 ms target at 10k. The 100k pool met its 80 ms target. The unfiltered inbox improved by 59% at 100k but exceeded the 400 ms goal by 78.35 ms. The filtered case exceeded it by 106.88 ms. For context, [Batch H](BATCH_H_RELEASE.md#recruiting-workload) recorded 74.18 and 896.58 ms for the inbox and 94.43 ms for the 100k pool.

MySQL used the invitation time index for large pages and the covering application index for conversion counts. Exact aggregates still traverse the matching invitations. The next optimization should measure count and page costs separately across many workspaces and retain the expiry and conversion checks.

Concurrent invitation responses produced one winner and one conflict. The winning status returned one row and exactly 99,999 invitations remained pending. Concurrent score changes preserved both revisions. Two reminder sweeps produced one notification through Redis. Local evidence is in `output/batch-i/before.log` and `output/batch-i/final.log`.

## Changed files

Edited 59 files across Batch I, including this report. The [task log](TASK_LOG.md#batch-i-progress) groups them by scope.

- [README.md](../README.md)
- [backend/app/Application/JobApplications/UseCases/ManageApplicationAssignment.php](../backend/app/Application/JobApplications/UseCases/ManageApplicationAssignment.php)
- [backend/app/Domain/JobApplications/Repositories/JobApplicationRepository.php](../backend/app/Domain/JobApplications/Repositories/JobApplicationRepository.php)
- [backend/app/Http/Controllers/Api/RecruiterFilterController.php](../backend/app/Http/Controllers/Api/RecruiterFilterController.php)
- [backend/app/Http/Controllers/Api/RecruiterFollowUpController.php](../backend/app/Http/Controllers/Api/RecruiterFollowUpController.php)
- [backend/app/Http/Controllers/Api/RubricLibraryController.php](../backend/app/Http/Controllers/Api/RubricLibraryController.php)
- [backend/app/Http/Controllers/Api/TalentPoolController.php](../backend/app/Http/Controllers/Api/TalentPoolController.php)
- [backend/app/Http/Controllers/Api/TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php)
- [backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php](../backend/app/Infrastructure/Persistence/Eloquent/AssignmentEscalation.php)
- [backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php](../backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php)
- [backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationRepository.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationRepository.php)
- [backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationTimeline.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationTimeline.php)
- [backend/app/Infrastructure/Persistence/Eloquent/ScheduledReassignments.php](../backend/app/Infrastructure/Persistence/Eloquent/ScheduledReassignments.php)
- [backend/app/Infrastructure/Persistence/Eloquent/SlaTrends.php](../backend/app/Infrastructure/Persistence/Eloquent/SlaTrends.php)
- [backend/app/Infrastructure/Persistence/Eloquent/WorkloadRebalance.php](../backend/app/Infrastructure/Persistence/Eloquent/WorkloadRebalance.php)
- [backend/app/Notifications/DeadlineNotification.php](../backend/app/Notifications/DeadlineNotification.php)
- [backend/database/migrations/2026_12_16_000001_create_recruiter_filter_presets.php](../backend/database/migrations/2026_12_16_000001_create_recruiter_filter_presets.php)
- [backend/database/migrations/2026_12_16_000002_create_recruiter_follow_ups.php](../backend/database/migrations/2026_12_16_000002_create_recruiter_follow_ups.php)
- [backend/database/migrations/2026_12_16_000003_record_assignment_history.php](../backend/database/migrations/2026_12_16_000003_record_assignment_history.php)
- [backend/database/migrations/2026_12_16_000004_invitation_read_indexes.php](../backend/database/migrations/2026_12_16_000004_invitation_read_indexes.php)
- [backend/lang/th.json](../backend/lang/th.json)
- [backend/resources/openapi.json](../backend/resources/openapi.json)
- [backend/routes/api.php](../backend/routes/api.php)
- [backend/tests/Benchmarks/Recruiting.php](../backend/tests/Benchmarks/Recruiting.php)
- [backend/tests/Feature/InvitationLifecycleTest.php](../backend/tests/Feature/InvitationLifecycleTest.php)
- [backend/tests/Feature/RecruiterFiltersTest.php](../backend/tests/Feature/RecruiterFiltersTest.php)
- [backend/tests/Feature/RecruiterFollowUpTest.php](../backend/tests/Feature/RecruiterFollowUpTest.php)
- [backend/tests/Feature/ReleaseRecoveryTest.php](../backend/tests/Feature/ReleaseRecoveryTest.php)
- [backend/tests/Feature/RubricLibraryTest.php](../backend/tests/Feature/RubricLibraryTest.php)
- [backend/tests/Feature/SlaTrendsTest.php](../backend/tests/Feature/SlaTrendsTest.php)
- [backend/tests/Feature/TalentConsentTest.php](../backend/tests/Feature/TalentConsentTest.php)
- [docs/BATCH_I_RELEASE.md](../docs/BATCH_I_RELEASE.md)
- [docs/NEXT_TASKS.md](../docs/NEXT_TASKS.md)
- [docs/TASK_LOG.md](../docs/TASK_LOG.md)
- [frontend/package-lock.json](../frontend/package-lock.json)
- [frontend/src/app/(dashboard)/dashboard/notifications/page.tsx](../frontend/src/app/%28dashboard%29/dashboard/notifications/page.tsx)
- [frontend/src/app/(dashboard)/employer/messages/[owner]/[application]/page.tsx](../frontend/src/app/%28dashboard%29/employer/messages/%5Bowner%5D/%5Bapplication%5D/page.tsx)
- [frontend/src/app/(dashboard)/employer/workday/page.tsx](../frontend/src/app/%28dashboard%29/employer/workday/page.tsx)
- [frontend/src/features/applications/presentation/components/Invitations.tsx](../frontend/src/features/applications/presentation/components/Invitations.tsx)
- [frontend/src/features/applications/presentation/components/JobApplicationDetailView.tsx](../frontend/src/features/applications/presentation/components/JobApplicationDetailView.tsx)
- [frontend/src/features/applications/presentation/components/TalentPool.tsx](../frontend/src/features/applications/presentation/components/TalentPool.tsx)
- [frontend/src/features/employer/presentation/FilterPresets.tsx](../frontend/src/features/employer/presentation/FilterPresets.tsx)
- [frontend/src/features/employer/presentation/FollowUps.tsx](../frontend/src/features/employer/presentation/FollowUps.tsx)
- [frontend/src/features/employer/presentation/SlaAnalytics.tsx](../frontend/src/features/employer/presentation/SlaAnalytics.tsx)
- [frontend/src/features/interviews/presentation/components/RubricComparison.tsx](../frontend/src/features/interviews/presentation/components/RubricComparison.tsx)
- [frontend/src/features/interviews/presentation/components/RubricLibrary.tsx](../frontend/src/features/interviews/presentation/components/RubricLibrary.tsx)
- [frontend/src/infrastructure/http/generated/openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts)
- [frontend/src/infrastructure/localization/jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts)
- [frontend/tests/applicationDetailStates.test.tsx](../frontend/tests/applicationDetailStates.test.tsx)
- [frontend/tests/filterPresets.test.tsx](../frontend/tests/filterPresets.test.tsx)
- [frontend/tests/followUps.test.tsx](../frontend/tests/followUps.test.tsx)
- [frontend/tests/invitations.test.tsx](../frontend/tests/invitations.test.tsx)
- [frontend/tests/notificationCenter.test.tsx](../frontend/tests/notificationCenter.test.tsx)
- [frontend/tests/publicCatalog.test.tsx](../frontend/tests/publicCatalog.test.tsx)
- [frontend/tests/releasePaths.test.tsx](../frontend/tests/releasePaths.test.tsx)
- [frontend/tests/rubricLibrary.test.tsx](../frontend/tests/rubricLibrary.test.tsx)
- [frontend/tests/slaTrends.test.tsx](../frontend/tests/slaTrends.test.tsx)
- [scripts/release-report.ps1](../scripts/release-report.ps1)
- [scripts/test-release-report.ps1](../scripts/test-release-report.ps1)
