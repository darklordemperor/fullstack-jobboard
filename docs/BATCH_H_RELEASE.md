# Batch H local release verification

15 December 2026 · [Task log](TASK_LOG.md) · [Release workflow](../scripts/verify-release.ps1)

**Local checks passed.** The verified application revision is `3ee4c5791054d41527576e2e408f35c092027753` on `jobboard/indexed-backlog`. The comparison starts at Batch G commit `fbf5280ea164a9d194f277b73e4650c6ad0a58c0`. The follow-up documentation commit records the results. Hosted CI and a staging deployment still need independent verification.

## Coverage and quality

| Measure | Required | Measured |
| --- | ---: | ---: |
| PHP statements | ≥96% | 96.05% (7,100 of 7,392) |
| Frontend lines | ≥92% | 92.96% |
| Frontend branches | ≥88% | 88.15% |
| SonarQube overall coverage | ≥93% | 93.5% |
| Overall duplication | ≤1.5% | 1.3% |

The local SonarQube previous-version gate passed with 94.4% new-code coverage, 0% new duplication and zero new violations. Reliability, security and maintainability received A. SonarQube reported zero bugs and zero vulnerabilities.

## Release checks

- SQLite applied all migrations, rolled back the four Batch H changes and reapplied them. Full Pint and the two architecture tests passed separately.
- Pest passed 239 tests with 5,098 assertions. Vitest passed 938 tests. OpenAPI type drift, lint, TypeScript and the Next.js production build passed.
- All seven report fixtures passed, including failures just below the coverage thresholds.
- Each browser ran in its own Compose project with a fresh database, one worker and no retries. All three passed the interview-to-hire and onboarding journeys. The skipped case in each engine targets a separately configured staging deployment. Visual snapshots run on Chromium only.

| Browser | Passed | Staging skipped |
| --- | ---: | ---: |
| chromium | 55 | 1 |
| firefox | 49 | 1 |
| webkit | 49 | 1 |

The complete local run used cached Docker images, an archived Composer vendor directory and installed frontend packages. The private scanner network pointed to a temporary local SonarQube instance. This run did not test fresh dependency installation. The machine-local evidence is in `output/release/3ee4c5791054-20261215-004036/readiness.json` beside the logs, Clover report and gate response.

## Recruiting workload

Run `php tests/Benchmarks/Recruiting.php` in the isolated benchmark service from [compose.benchmark.yml](../compose.benchmark.yml) with a fresh project and installed dependencies. Remove the project volumes after the run. The benchmark guards its database and Redis configuration and requires an empty MySQL schema. It loads one employer and one scorecard per interview. Timings are median milliseconds for three local reads of the first page or one interview. Production latency will depend on the workload.

| Query | 10k before | 10k after | 100k before | 100k after |
| --- | ---: | ---: | ---: | ---: |
| Talent pool | 52.69 | 10.68 | 483.62 | 94.43 |
| Invitation inbox | 101.13 | 74.18 | 1,183.79 | 896.58 |
| Scorecard | 1.77 | 1.30 | 1.16 | 1.38 |

The pool plan switched from scanning users to the pool page index. Invitation counts remain the slowest operation. Scorecard reads showed no consistent speedup. Two competing invitation decisions yielded one success and one conflict. Both concurrent score changes were preserved and two reminder sweeps produced one database notification through Redis.

## Changed files

67 files across the batch, including this report. [Task details and commits](TASK_LOG.md) are grouped by phase index.

- [README.md](../README.md)
- [backend/app/Http/Controllers/Api/AdminOperationsController.php](../backend/app/Http/Controllers/Api/AdminOperationsController.php)
- [backend/app/Http/Controllers/Api/ApplicationMessageController.php](../backend/app/Http/Controllers/Api/ApplicationMessageController.php)
- [backend/app/Http/Controllers/Api/CandidateDataExportController.php](../backend/app/Http/Controllers/Api/CandidateDataExportController.php)
- [backend/app/Http/Controllers/Api/PlanningPreferencesController.php](../backend/app/Http/Controllers/Api/PlanningPreferencesController.php)
- [backend/app/Http/Controllers/Api/RecruiterWorkdayController.php](../backend/app/Http/Controllers/Api/RecruiterWorkdayController.php)
- [backend/app/Http/Controllers/Api/RubricLibraryController.php](../backend/app/Http/Controllers/Api/RubricLibraryController.php)
- [backend/app/Http/Controllers/Api/TalentPoolController.php](../backend/app/Http/Controllers/Api/TalentPoolController.php)
- [backend/app/Http/Controllers/Api/TalentResponsesController.php](../backend/app/Http/Controllers/Api/TalentResponsesController.php)
- [backend/app/Http/Resources/JobApplicationResource.php](../backend/app/Http/Resources/JobApplicationResource.php)
- [backend/app/Http/Resources/SavedResumeResource.php](../backend/app/Http/Resources/SavedResumeResource.php)
- [backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php](../backend/app/Infrastructure/Persistence/Eloquent/DeadlineReminders.php)
- [backend/app/Infrastructure/Persistence/Eloquent/EloquentCandidateAccountClosure.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentCandidateAccountClosure.php)
- [backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewScorecards.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentInterviewScorecards.php)
- [backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationRepository.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobApplicationRepository.php)
- [backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingTemplates.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentJobListingTemplates.php)
- [backend/app/Infrastructure/Persistence/Eloquent/EloquentOnboardingChecklist.php](../backend/app/Infrastructure/Persistence/Eloquent/EloquentOnboardingChecklist.php)
- [backend/app/Infrastructure/Persistence/Eloquent/SlaTrends.php](../backend/app/Infrastructure/Persistence/Eloquent/SlaTrends.php)
- [backend/app/Notifications/DeadlineNotification.php](../backend/app/Notifications/DeadlineNotification.php)
- [backend/app/Providers/AppServiceProvider.php](../backend/app/Providers/AppServiceProvider.php)
- [backend/database/migrations/2026_12_15_000001_planning_preferences.php](../backend/database/migrations/2026_12_15_000001_planning_preferences.php)
- [backend/database/migrations/2026_12_15_000002_rubric_library.php](../backend/database/migrations/2026_12_15_000002_rubric_library.php)
- [backend/database/migrations/2026_12_15_000003_stage_limit_history.php](../backend/database/migrations/2026_12_15_000003_stage_limit_history.php)
- [backend/database/migrations/2026_12_15_000004_pool_page_index.php](../backend/database/migrations/2026_12_15_000004_pool_page_index.php)
- [backend/lang/th.json](../backend/lang/th.json)
- [backend/resources/openapi.json](../backend/resources/openapi.json)
- [backend/routes/api.php](../backend/routes/api.php)
- [backend/tests/Benchmarks/Recruiting.php](../backend/tests/Benchmarks/Recruiting.php)
- [backend/tests/Feature/InvitationLifecycleTest.php](../backend/tests/Feature/InvitationLifecycleTest.php)
- [backend/tests/Feature/JobBoardWorkflowExtensionsTest.php](../backend/tests/Feature/JobBoardWorkflowExtensionsTest.php)
- [backend/tests/Feature/PlanningPreferencesTest.php](../backend/tests/Feature/PlanningPreferencesTest.php)
- [backend/tests/Feature/RecruitingBacklogApiTest.php](../backend/tests/Feature/RecruitingBacklogApiTest.php)
- [backend/tests/Feature/RubricLibraryTest.php](../backend/tests/Feature/RubricLibraryTest.php)
- [backend/tests/Feature/ScannerTransportTest.php](../backend/tests/Feature/ScannerTransportTest.php)
- [backend/tests/Feature/SlaTrendsTest.php](../backend/tests/Feature/SlaTrendsTest.php)
- [backend/tests/Feature/TalentConsentTest.php](../backend/tests/Feature/TalentConsentTest.php)
- [docs/BATCH_H_RELEASE.md](../docs/BATCH_H_RELEASE.md)
- [docs/TASK_LOG.md](../docs/TASK_LOG.md)
- [frontend/src/app/(dashboard)/employer/workday/page.tsx](../frontend/src/app/%28dashboard%29/employer/workday/page.tsx)
- [frontend/src/features/applications/presentation/components/ConsentDashboard.tsx](../frontend/src/features/applications/presentation/components/ConsentDashboard.tsx)
- [frontend/src/features/applications/presentation/components/Invitations.tsx](../frontend/src/features/applications/presentation/components/Invitations.tsx)
- [frontend/src/features/applications/presentation/components/OfferScoring.tsx](../frontend/src/features/applications/presentation/components/OfferScoring.tsx)
- [frontend/src/features/applications/presentation/components/PreferenceSync.tsx](../frontend/src/features/applications/presentation/components/PreferenceSync.tsx)
- [frontend/src/features/employer/presentation/SlaAnalytics.tsx](../frontend/src/features/employer/presentation/SlaAnalytics.tsx)
- [frontend/src/features/interviews/presentation/components/InterviewScorecard.tsx](../frontend/src/features/interviews/presentation/components/InterviewScorecard.tsx)
- [frontend/src/features/interviews/presentation/components/RubricLibrary.tsx](../frontend/src/features/interviews/presentation/components/RubricLibrary.tsx)
- [frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx](../frontend/src/features/jobs/presentation/components/CandidateCalendar.tsx)
- [frontend/src/infrastructure/http/generated/openapi.ts](../frontend/src/infrastructure/http/generated/openapi.ts)
- [frontend/src/infrastructure/localization/jobSearchMessages.ts](../frontend/src/infrastructure/localization/jobSearchMessages.ts)
- [frontend/tests/accountJourneys.test.tsx](../frontend/tests/accountJourneys.test.tsx)
- [frontend/tests/batchF.test.tsx](../frontend/tests/batchF.test.tsx)
- [frontend/tests/consents.test.tsx](../frontend/tests/consents.test.tsx)
- [frontend/tests/dashboardJourneys.test.tsx](../frontend/tests/dashboardJourneys.test.tsx)
- [frontend/tests/invitations.test.tsx](../frontend/tests/invitations.test.tsx)
- [frontend/tests/moderationJourneys.test.tsx](../frontend/tests/moderationJourneys.test.tsx)
- [frontend/tests/notificationCenter.test.tsx](../frontend/tests/notificationCenter.test.tsx)
- [frontend/tests/offerScoring.test.tsx](../frontend/tests/offerScoring.test.tsx)
- [frontend/tests/pipelineJourneys.test.tsx](../frontend/tests/pipelineJourneys.test.tsx)
- [frontend/tests/preferenceSync.test.tsx](../frontend/tests/preferenceSync.test.tsx)
- [frontend/tests/recruitingProgress.test.tsx](../frontend/tests/recruitingProgress.test.tsx)
- [frontend/tests/releaseJourneys.test.tsx](../frontend/tests/releaseJourneys.test.tsx)
- [frontend/tests/rubricLibrary.test.tsx](../frontend/tests/rubricLibrary.test.tsx)
- [frontend/tests/slaTrends.test.tsx](../frontend/tests/slaTrends.test.tsx)
- [scripts/release-report.ps1](../scripts/release-report.ps1)
- [scripts/sonar-quality.ps1](../scripts/sonar-quality.ps1)
- [scripts/test-release-report.ps1](../scripts/test-release-report.ps1)
- [scripts/verify-release.ps1](../scripts/verify-release.ps1)
