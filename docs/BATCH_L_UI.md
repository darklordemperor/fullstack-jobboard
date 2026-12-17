# Batch L · Language, themes and responsive layouts

17 December 2026 · Local verification against the Batch K baseline `bded4ae`. [Phase index](NEXT_TASKS.md#batch-l) · [Task log](TASK_LOG.md#batch-l-progress) · [Frontend usage](../frontend/README.md#language-and-appearance)

## What changed

1. Removed framework and data-source labels and duplicate search totals. Restored legible inbox text and replaced the two-option language control with one current-language button.
2. Localized jobseeker forms and status labels, recruiter controls and administration screens. Added device-level System, Light and Dark choices.
3. Made the active workspace tab visible on narrow screens, moved job tools below search results and hid interview totals when there are no interviews. Unfiltered search no longer applies a hidden salary ceiling.
4. Refreshed six visual baselines, added a layout matrix and tested the four reported Thai pages.

## Verification

| Check | Result |
| --- | --- |
| Frontend at `07b0959` | 974 tests passed across 77 files. V8 line coverage 94.25%. ESLint, TypeScript and Next.js production build passed. |
| Isolated backend | 256 tests passed with 5,245 assertions. No backend or database changes. |
| Chromium | 57 passed, one selector failure and one staging-only skip on the full rerun. All eight focused tests passed with the corrected selector. Results overlap. |
| Visual checks | Six snapshot comparisons. Three roles × English and Thai × Light and Dark × widths 390, 768 and 1440. Four additional Thai routes at 680px. System theme checked against both OS settings on Messages. |
| SonarQube at `07b0959` | OK, 94.5% overall coverage, 90.8% new coverage, 1.83% new duplication and 0 new issues. |

The first scan exceeded the 3% duplication threshold at 3.71%. Shared interview filters (`f813f18`) brought it below the threshold. The saved-job test now checks the pressed filter and singular count (`594d87e`). Application statuses, decisions and dates use the selected language (`07b0959`). A separate Thai Chromium check verified the status options and counts with populated application history.

The final test-only change (`78487d7`) scoped the attendance check to the scheduled interview article. Both interview tests passed on fresh fixtures. TypeScript and targeted ESLint passed after the change. The full suite and scan were not repeated after this test-only commit.

## Limits

Checks used local disposable data. Staging, Firefox, WebKit and a full accessibility audit remain unverified. The matrix checks selected routes and states. User-written content, employer data and unfamiliar server errors can still appear in their original language. Local screenshots and test reports under `output/batch-l/` are ignored by Git.

## Edited 88 files

- [`README.md`](../README.md)
- [`docs/BATCH_L_UI.md`](../docs/BATCH_L_UI.md)
- [`docs/NEXT_TASKS.md`](../docs/NEXT_TASKS.md)
- [`docs/TASK_LOG.md`](../docs/TASK_LOG.md)
- [`frontend/README.md`](../frontend/README.md)
- [`frontend/e2e/01-locale-theme.visual.spec.ts`](../frontend/e2e/01-locale-theme.visual.spec.ts)
- [`frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/admin-desktop.png`](../frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/admin-desktop.png)
- [`frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/admin-mobile.png`](../frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/admin-mobile.png)
- [`frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/employer-desktop.png`](../frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/employer-desktop.png)
- [`frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/employer-mobile.png`](../frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/employer-mobile.png)
- [`frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/jobseeker-desktop.png`](../frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/jobseeker-desktop.png)
- [`frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/jobseeker-mobile.png`](../frontend/e2e/__screenshots__/00-role-entry.visual.spec.ts/jobseeker-mobile.png)
- [`frontend/e2e/application-messages.spec.ts`](../frontend/e2e/application-messages.spec.ts)
- [`frontend/e2e/continuous-hire.spec.ts`](../frontend/e2e/continuous-hire.spec.ts)
- [`frontend/e2e/interview-scheduling.spec.ts`](../frontend/e2e/interview-scheduling.spec.ts)
- [`frontend/e2e/job-search-language.spec.ts`](../frontend/e2e/job-search-language.spec.ts)
- [`frontend/e2e/mobile-job-search.spec.ts`](../frontend/e2e/mobile-job-search.spec.ts)
- [`frontend/src/app/(dashboard)/admin/audit-log/page.tsx`](../frontend/src/app/%28dashboard%29/admin/audit-log/page.tsx)
- [`frontend/src/app/(dashboard)/admin/dashboard/page.tsx`](../frontend/src/app/%28dashboard%29/admin/dashboard/page.tsx)
- [`frontend/src/app/(dashboard)/admin/listing-reports/[id]/page.tsx`](../frontend/src/app/%28dashboard%29/admin/listing-reports/%5Bid%5D/page.tsx)
- [`frontend/src/app/(dashboard)/admin/listing-reports/page.tsx`](../frontend/src/app/%28dashboard%29/admin/listing-reports/page.tsx)
- [`frontend/src/app/(dashboard)/admin/operations/page.tsx`](../frontend/src/app/%28dashboard%29/admin/operations/page.tsx)
- [`frontend/src/app/(dashboard)/admin/operations/resume-retention/page.tsx`](../frontend/src/app/%28dashboard%29/admin/operations/resume-retention/page.tsx)
- [`frontend/src/app/(dashboard)/dashboard/notifications/page.tsx`](../frontend/src/app/%28dashboard%29/dashboard/notifications/page.tsx)
- [`frontend/src/app/(dashboard)/employer/analytics/page.tsx`](../frontend/src/app/%28dashboard%29/employer/analytics/page.tsx)
- [`frontend/src/app/(dashboard)/employer/company-profile/page.tsx`](../frontend/src/app/%28dashboard%29/employer/company-profile/page.tsx)
- [`frontend/src/app/(dashboard)/employer/interviews/page.tsx`](../frontend/src/app/%28dashboard%29/employer/interviews/page.tsx)
- [`frontend/src/app/(dashboard)/employer/jobs/[id]/applicants/page.tsx`](../frontend/src/app/%28dashboard%29/employer/jobs/%5Bid%5D/applicants/page.tsx)
- [`frontend/src/app/(dashboard)/employer/jobs/[id]/edit/page.tsx`](../frontend/src/app/%28dashboard%29/employer/jobs/%5Bid%5D/edit/page.tsx)
- [`frontend/src/app/(dashboard)/employer/jobs/[id]/preview/page.tsx`](../frontend/src/app/%28dashboard%29/employer/jobs/%5Bid%5D/preview/page.tsx)
- [`frontend/src/app/(dashboard)/employer/jobs/new/page.tsx`](../frontend/src/app/%28dashboard%29/employer/jobs/new/page.tsx)
- [`frontend/src/app/(dashboard)/employer/jobs/page.tsx`](../frontend/src/app/%28dashboard%29/employer/jobs/page.tsx)
- [`frontend/src/app/(dashboard)/employer/jobs/templates/page.tsx`](../frontend/src/app/%28dashboard%29/employer/jobs/templates/page.tsx)
- [`frontend/src/app/(dashboard)/employer/messages/[owner]/[application]/page.tsx`](../frontend/src/app/%28dashboard%29/employer/messages/%5Bowner%5D/%5Bapplication%5D/page.tsx)
- [`frontend/src/app/(dashboard)/employer/team/page.tsx`](../frontend/src/app/%28dashboard%29/employer/team/page.tsx)
- [`frontend/src/app/(dashboard)/jobseeker/applications/page.tsx`](../frontend/src/app/%28dashboard%29/jobseeker/applications/page.tsx)
- [`frontend/src/app/(dashboard)/jobseeker/browse/page.tsx`](../frontend/src/app/%28dashboard%29/jobseeker/browse/page.tsx)
- [`frontend/src/app/(dashboard)/jobseeker/career-profile/page.tsx`](../frontend/src/app/%28dashboard%29/jobseeker/career-profile/page.tsx)
- [`frontend/src/app/(dashboard)/jobseeker/interviews/page.tsx`](../frontend/src/app/%28dashboard%29/jobseeker/interviews/page.tsx)
- [`frontend/src/app/(dashboard)/jobseeker/resumes/page.tsx`](../frontend/src/app/%28dashboard%29/jobseeker/resumes/page.tsx)
- [`frontend/src/app/(dashboard)/jobseeker/saved-searches/page.tsx`](../frontend/src/app/%28dashboard%29/jobseeker/saved-searches/page.tsx)
- [`frontend/src/app/globals.css`](../frontend/src/app/globals.css)
- [`frontend/src/app/jobs/layout.tsx`](../frontend/src/app/jobs/layout.tsx)
- [`frontend/src/app/layout.tsx`](../frontend/src/app/layout.tsx)
- [`frontend/src/app/team-invitation/page.tsx`](../frontend/src/app/team-invitation/page.tsx)
- [`frontend/src/features/admin/presentation/components/AdminAuditLogPanel.tsx`](../frontend/src/features/admin/presentation/components/AdminAuditLogPanel.tsx)
- [`frontend/src/features/admin/presentation/components/ListingReportPagination.tsx`](../frontend/src/features/admin/presentation/components/ListingReportPagination.tsx)
- [`frontend/src/features/admin/presentation/components/ModerationAppealsPanel.tsx`](../frontend/src/features/admin/presentation/components/ModerationAppealsPanel.tsx)
- [`frontend/src/features/applications/presentation/components/ApplicantPipeline.tsx`](../frontend/src/features/applications/presentation/components/ApplicantPipeline.tsx)
- [`frontend/src/features/applications/presentation/components/ApplicationMessages.tsx`](../frontend/src/features/applications/presentation/components/ApplicationMessages.tsx)
- [`frontend/src/features/applications/presentation/components/ConversationInbox.test.tsx`](../frontend/src/features/applications/presentation/components/ConversationInbox.test.tsx)
- [`frontend/src/features/applications/presentation/components/ConversationInbox.tsx`](../frontend/src/features/applications/presentation/components/ConversationInbox.tsx)
- [`frontend/src/features/applications/presentation/components/HiringReport.tsx`](../frontend/src/features/applications/presentation/components/HiringReport.tsx)
- [`frontend/src/features/applications/presentation/components/JobOfferHistory.tsx`](../frontend/src/features/applications/presentation/components/JobOfferHistory.tsx)
- [`frontend/src/features/applications/presentation/components/OfferApprovalPanel.tsx`](../frontend/src/features/applications/presentation/components/OfferApprovalPanel.tsx)
- [`frontend/src/features/applications/presentation/components/OnboardingChecklist.tsx`](../frontend/src/features/applications/presentation/components/OnboardingChecklist.tsx)
- [`frontend/src/features/applications/presentation/components/RecruiterNotes.tsx`](../frontend/src/features/applications/presentation/components/RecruiterNotes.tsx)
- [`frontend/src/features/applications/presentation/components/SendJobOfferForm.tsx`](../frontend/src/features/applications/presentation/components/SendJobOfferForm.tsx)
- [`frontend/src/features/applications/presentation/components/StageDurations.tsx`](../frontend/src/features/applications/presentation/components/StageDurations.tsx)
- [`frontend/src/features/auth/presentation/components/AccountSettingsDialog.tsx`](../frontend/src/features/auth/presentation/components/AccountSettingsDialog.tsx)
- [`frontend/src/features/auth/presentation/components/DashboardRoleGuard.tsx`](../frontend/src/features/auth/presentation/components/DashboardRoleGuard.tsx)
- [`frontend/src/features/auth/presentation/components/DashboardSessionHeader.tsx`](../frontend/src/features/auth/presentation/components/DashboardSessionHeader.tsx)
- [`frontend/src/features/auth/presentation/components/LoginForm.tsx`](../frontend/src/features/auth/presentation/components/LoginForm.tsx)
- [`frontend/src/features/auth/presentation/components/RegisterForm.tsx`](../frontend/src/features/auth/presentation/components/RegisterForm.tsx)
- [`frontend/src/features/employer/presentation/Rebalance.tsx`](../frontend/src/features/employer/presentation/Rebalance.tsx)
- [`frontend/src/features/employer/presentation/components/EmployerJobForm.tsx`](../frontend/src/features/employer/presentation/components/EmployerJobForm.tsx)
- [`frontend/src/features/employer/presentation/components/OnboardingTemplateEditor.tsx`](../frontend/src/features/employer/presentation/components/OnboardingTemplateEditor.tsx)
- [`frontend/src/features/employer/presentation/components/RecruitingRounds.tsx`](../frontend/src/features/employer/presentation/components/RecruitingRounds.tsx)
- [`frontend/src/features/interviews/presentation/components/InterviewAvailabilityMessage.tsx`](../frontend/src/features/interviews/presentation/components/InterviewAvailabilityMessage.tsx)
- [`frontend/src/features/interviews/presentation/components/InterviewChoicePanel.tsx`](../frontend/src/features/interviews/presentation/components/InterviewChoicePanel.tsx)
- [`frontend/src/features/interviews/presentation/components/InterviewFeedbackPanel.tsx`](../frontend/src/features/interviews/presentation/components/InterviewFeedbackPanel.tsx)
- [`frontend/src/features/interviews/presentation/components/InterviewRescheduleProposalPanel.tsx`](../frontend/src/features/interviews/presentation/components/InterviewRescheduleProposalPanel.tsx)
- [`frontend/src/features/interviews/presentation/components/InterviewRescheduleRequestForm.tsx`](../frontend/src/features/interviews/presentation/components/InterviewRescheduleRequestForm.tsx)
- [`frontend/src/features/interviews/presentation/components/InterviewScheduleChange.tsx`](../frontend/src/features/interviews/presentation/components/InterviewScheduleChange.tsx)
- [`frontend/src/features/interviews/presentation/components/InterviewScheduleForm.tsx`](../frontend/src/features/interviews/presentation/components/InterviewScheduleForm.tsx)
- [`frontend/src/features/interviews/presentation/components/InterviewScorecard.tsx`](../frontend/src/features/interviews/presentation/components/InterviewScorecard.tsx)
- [`frontend/src/features/interviews/presentation/components/InterviewStatusFilters.tsx`](../frontend/src/features/interviews/presentation/components/InterviewStatusFilters.tsx)
- [`frontend/src/features/notifications/presentation/components/NotificationCenterDropdown.tsx`](../frontend/src/features/notifications/presentation/components/NotificationCenterDropdown.tsx)
- [`frontend/src/infrastructure/localization/JobSearchLanguagePicker.tsx`](../frontend/src/infrastructure/localization/JobSearchLanguagePicker.tsx)
- [`frontend/src/infrastructure/localization/JobSearchLanguageProvider.tsx`](../frontend/src/infrastructure/localization/JobSearchLanguageProvider.tsx)
- [`frontend/src/infrastructure/localization/ThemePicker.tsx`](../frontend/src/infrastructure/localization/ThemePicker.tsx)
- [`frontend/src/infrastructure/localization/dashboard.th.json`](../frontend/src/infrastructure/localization/dashboard.th.json)
- [`frontend/src/infrastructure/localization/jobSearchMessages.ts`](../frontend/src/infrastructure/localization/jobSearchMessages.ts)
- [`frontend/tests/applicationHistory.test.tsx`](../frontend/tests/applicationHistory.test.tsx)
- [`frontend/tests/jobSearchAndListing.test.tsx`](../frontend/tests/jobSearchAndListing.test.tsx)
- [`frontend/tests/localePages.test.tsx`](../frontend/tests/localePages.test.tsx)
- [`frontend/tests/routeContracts.test.tsx`](../frontend/tests/routeContracts.test.tsx)
- [`frontend/tests/theme.test.tsx`](../frontend/tests/theme.test.tsx)
