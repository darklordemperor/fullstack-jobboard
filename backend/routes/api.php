<?php

use App\Domain\JobApplications\ValueObjects\OnlineResume;
use App\Http\Controllers\Api\ActivityReportController;
use App\Http\Controllers\Api\AdminAuditLogController;
use App\Http\Controllers\Api\AdminDashboardController;
use App\Http\Controllers\Api\AdminJobListingReportController;
use App\Http\Controllers\Api\AdminOperationsController;
use App\Http\Controllers\Api\AdminResumeRetentionController;
use App\Http\Controllers\Api\ApplicationAssignmentController;
use App\Http\Controllers\Api\ApplicationMessageController;
use App\Http\Controllers\Api\Auth\AccountSecurityController;
use App\Http\Controllers\Api\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Api\Auth\RegisteredUserController;
use App\Http\Controllers\Api\Auth\SessionController;
use App\Http\Controllers\Api\Auth\TwoFactorController;
use App\Http\Controllers\Api\CandidateAccountClosureController;
use App\Http\Controllers\Api\CandidateDataExportController;
use App\Http\Controllers\Api\CandidatePlanningController;
use App\Http\Controllers\Api\CareerProfileController;
use App\Http\Controllers\Api\CompanyFollowController;
use App\Http\Controllers\Api\CompanyProfileController;
use App\Http\Controllers\Api\DiscoveryController;
use App\Http\Controllers\Api\EmployerAccountClosureController;
use App\Http\Controllers\Api\EmployerJobListingController;
use App\Http\Controllers\Api\HiringReportController;
use App\Http\Controllers\Api\InterviewController;
use App\Http\Controllers\Api\InterviewFeedbackController;
use App\Http\Controllers\Api\InterviewScorecardController;
use App\Http\Controllers\Api\JobApplicationController;
use App\Http\Controllers\Api\JobApplicationDraftController;
use App\Http\Controllers\Api\JobListingController;
use App\Http\Controllers\Api\JobListingImportController;
use App\Http\Controllers\Api\JobListingReportController;
use App\Http\Controllers\Api\JobListingTemplateController;
use App\Http\Controllers\Api\JobOfferController;
use App\Http\Controllers\Api\JobViewController;
use App\Http\Controllers\Api\ModerationAppealController;
use App\Http\Controllers\Api\ModerationTriageController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OnboardingTemplateController;
use App\Http\Controllers\Api\OpenApiController;
use App\Http\Controllers\Api\PlanningPreferencesController;
use App\Http\Controllers\Api\PushSubscriptionController;
use App\Http\Controllers\Api\RecruiterAvailabilityController;
use App\Http\Controllers\Api\RecruiterFilterController;
use App\Http\Controllers\Api\RecruiterFollowUpController;
use App\Http\Controllers\Api\RecruiterNoteController;
use App\Http\Controllers\Api\RecruiterWorkdayController;
use App\Http\Controllers\Api\RecruitingApplicationController;
use App\Http\Controllers\Api\RecruitingCampaignEventController;
use App\Http\Controllers\Api\RecruitingMessageTemplateController;
use App\Http\Controllers\Api\RecruitingTeamController;
use App\Http\Controllers\Api\RubricLibraryController;
use App\Http\Controllers\Api\SalaryInsightController;
use App\Http\Controllers\Api\SavedJobListingController;
use App\Http\Controllers\Api\SavedJobSearchController;
use App\Http\Controllers\Api\SavedResumeController;
use App\Http\Controllers\Api\SharedProfileController;
use App\Http\Controllers\Api\TalentPoolController;
use App\Http\Controllers\Api\TalentResponsesController;
use App\Http\Middleware\EnsureEmailIsVerified;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Middleware\ResumeExistingSession;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;

Route::get('/openapi.json', OpenApiController::class);

Route::get('/admin/dashboard', AdminDashboardController::class)
    ->middleware('auth:sanctum');
Route::get('/admin/activity', [ActivityReportController::class, 'platform'])->middleware('auth:sanctum');
Route::get('/admin/users/{user}/activity', [ActivityReportController::class, 'account'])
    ->middleware('auth:sanctum')->whereNumber('user');
Route::get('/admin/audit-entries', AdminAuditLogController::class)
    ->middleware('auth:sanctum');
Route::get('/admin/operations', AdminOperationsController::class)
    ->middleware('auth:sanctum');
Route::post('/admin/operations/file-scans/{scan}/retry', [AdminOperationsController::class, 'retryFileScan'])
    ->middleware('auth:sanctum')->whereUuid('scan');
Route::post('/admin/operations/maintenance/{failure}/retry', [AdminOperationsController::class, 'retryMaintenance'])
    ->middleware(['auth:sanctum', 'throttle:10,1'])->whereNumber('failure');
Route::get('/admin/resume-retention', [AdminResumeRetentionController::class, 'preview'])->middleware('auth:sanctum');
Route::post('/admin/resume-retention/{application}', [AdminResumeRetentionController::class, 'remove'])
    ->middleware(['auth:sanctum', 'throttle:20,1'])->whereNumber('application');
Route::post('/admin/operations/digest-runs/{run}/retry', [AdminOperationsController::class, 'retryDigest'])
    ->middleware(['auth:sanctum', 'throttle:20,1'])->whereNumber('run');
Route::get('/admin/users', [AdminDashboardController::class, 'users'])
    ->middleware('auth:sanctum');
Route::patch('/admin/users/{user}', [AdminDashboardController::class, 'updateUser'])
    ->middleware('auth:sanctum')
    ->whereNumber('user');
Route::prefix('admin/job-listing-reports')->middleware('auth:sanctum')->group(function (): void {
    Route::get('/', [AdminJobListingReportController::class, 'index']);
    Route::get('/{report}', [AdminJobListingReportController::class, 'show'])->whereNumber('report');
    Route::post('/{report}/decisions', [AdminJobListingReportController::class, 'storeDecision'])->whereNumber('report');
});

Route::prefix('notifications')->middleware('auth:sanctum')->group(function (): void {
    Route::match(['get', 'put'], '/preferences', [NotificationController::class, 'preferences']);
    Route::get('/push', [PushSubscriptionController::class, 'show']);
    Route::post('/push', [PushSubscriptionController::class, 'store'])->middleware('throttle:30,1');
    Route::delete('/push', [PushSubscriptionController::class, 'destroy'])->middleware('throttle:30,1');
    Route::get('/', [NotificationController::class, 'index']);
    Route::patch('/{notification}/read', [NotificationController::class, 'markAsRead']);
    Route::post('/read-all', [NotificationController::class, 'markAllAsRead']);
});

Route::prefix('auth')->group(function (): void {
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])
        ->middleware('throttle:login');
    Route::post('/register', [RegisteredUserController::class, 'store'])
        ->middleware('throttle:register');
    Route::post('/forgot-password', [AccountSecurityController::class, 'send'])
        ->middleware('throttle:account-recovery');
    Route::post('/reset-password', [AccountSecurityController::class, 'reset'])
        ->middleware('throttle:account-recovery');
    Route::post('/verify-email/{id}/{hash}', [AccountSecurityController::class, 'verify'])
        ->name('auth.email.verify')
        ->whereNumber('id')
        ->where('hash', '[a-f0-9]{64}')
        ->middleware(['throttle:12,1', 'signed:relative']);

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/me', [AuthenticatedSessionController::class, 'show']);
        Route::patch('/profile', [AuthenticatedSessionController::class, 'update']);
        Route::patch('/language', [AuthenticatedSessionController::class, 'updateLanguage']);
        Route::post('/logout', [AuthenticatedSessionController::class, 'destroy']);
        Route::get('/sessions', [SessionController::class, 'index']);
        Route::delete('/sessions', [SessionController::class, 'destroyOthers'])->middleware('throttle:20,1');
        Route::delete('/sessions/{session}', [SessionController::class, 'destroy'])
            ->middleware('throttle:20,1')->where('session', '[a-f0-9]{64}');
        Route::get('/two-factor', [TwoFactorController::class, 'show']);
        Route::middleware('throttle:10,1')->group(function (): void {
            Route::post('/two-factor', [TwoFactorController::class, 'prepare']);
            Route::post('/two-factor/confirm', [TwoFactorController::class, 'confirm']);
            Route::delete('/two-factor', [TwoFactorController::class, 'destroy']);
        });
        Route::post('/email-verification', [AccountSecurityController::class, 'resend'])
            ->middleware('throttle:3,1');
    });
});

Route::get('/me', [AuthenticatedSessionController::class, 'show'])
    ->middleware('auth:sanctum');
Route::get('/jobseeker/account-export', CandidateDataExportController::class)
    ->middleware(['auth:sanctum', 'throttle:5,1']);
Route::get('/jobseeker/account-closure', [CandidateAccountClosureController::class, 'show'])
    ->middleware('auth:sanctum');
Route::post('/jobseeker/account-closure', [CandidateAccountClosureController::class, 'store'])
    ->middleware(['auth:sanctum', 'throttle:5,1']);
Route::get('/employer/account-closure', [EmployerAccountClosureController::class, 'show'])
    ->middleware('auth:sanctum');
Route::post('/employer/account-closure', [EmployerAccountClosureController::class, 'store'])
    ->middleware(['auth:sanctum', 'throttle:5,1']);

Route::get('/job-listings', [JobListingController::class, 'index']);
Route::get('/job-listings/sitemap', [JobListingController::class, 'sitemap']);
Route::get('/salary-insights', SalaryInsightController::class);
Route::get('/companies/{company}', [CompanyProfileController::class, 'show'])->whereNumber('company');
Route::get('/companies/{company}/logo', [CompanyProfileController::class, 'logo'])
    ->withoutMiddleware(EnsureFrontendRequestsAreStateful::class)
    ->whereNumber('company')->name('companies.logo');
Route::get('/job-listings/{jobListing}/similar', [JobListingController::class, 'similar'])->whereNumber('jobListing');
Route::get('/job-listings/{jobListing}', [JobListingController::class, 'show'])
    ->whereNumber('jobListing');
Route::post('/job-listings/{jobListing}/campaign-events', RecruitingCampaignEventController::class)
    ->middleware('throttle:60,1')->whereNumber('jobListing');
Route::post('/job-listings/{jobListing}/views', JobViewController::class)
    ->withoutMiddleware(EnsureFrontendRequestsAreStateful::class)
    ->middleware([ResumeExistingSession::class, 'throttle:60,1'])->whereNumber('jobListing');
Route::post('/job-listings/{jobListing}/applications', [JobApplicationController::class, 'store'])
    ->middleware(['auth:sanctum', EnsureEmailIsVerified::class])
    ->whereNumber('jobListing');
Route::prefix('job-listings/{jobListing}/application-draft')->middleware('auth:sanctum')->group(function (): void {
    Route::get('/', [JobApplicationDraftController::class, 'showDraft'])->whereNumber('jobListing');
    Route::post('/', [JobApplicationDraftController::class, 'storeDraft'])->middleware(EnsureEmailIsVerified::class)->whereNumber('jobListing');
    Route::delete('/', [JobApplicationDraftController::class, 'destroyDraft'])->whereNumber('jobListing');
});
Route::post('/job-listings/{jobListing}/reports', JobListingReportController::class)
    ->middleware(['auth:sanctum', 'throttle:10,1'])
    ->whereNumber('jobListing');
Route::get('/job-applications/{jobApplication}', [JobApplicationController::class, 'show'])
    ->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber('jobApplication');
Route::get('/job-applications/{jobApplication}/resume', [JobApplicationController::class, 'resume'])
    ->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])
    ->whereNumber('jobApplication');
Route::get('/job-applications/{jobApplication}/offers', [JobOfferController::class, 'offerHistory'])
    ->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber('jobApplication');

Route::get('/job-applications/{jobApplication}/times', [RecruitingApplicationController::class, 'times'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['jobApplication']);

Route::post('/job-applications/{jobApplication}/times', [RecruitingApplicationController::class, 'offerTimes'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['jobApplication']);

Route::post('/job-applications/{jobApplication}/times/{choice}', [RecruitingApplicationController::class, 'book'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['jobApplication', 'choice']);

Route::get('/employer/interviews/{interview}/scorecard', [InterviewScorecardController::class, 'index'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['interview']);

Route::post('/employer/interviews/{interview}/scorecard/rubric', [InterviewScorecardController::class, 'publishRubric'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['interview']);

Route::post('/employer/interviews/{interview}/scorecard', [InterviewScorecardController::class, 'score'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['interview']);

Route::get('/employer/applications/{jobApplication}/approval', [RecruitingApplicationController::class, 'approval'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['jobApplication']);

Route::post('/employer/applications/{jobApplication}/approval', [RecruitingApplicationController::class, 'draft'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['jobApplication']);

Route::post('/employer/applications/{jobApplication}/approval/{approval}', [RecruitingApplicationController::class, 'resolveOffer'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['jobApplication', 'approval']);

Route::get('/job-applications/{jobApplication}/onboarding', [RecruitingApplicationController::class, 'checklist'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['jobApplication']);

Route::post('/job-applications/{jobApplication}/onboarding/{task}', [RecruitingApplicationController::class, 'completeTask'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber(['jobApplication', 'task']);

Route::get('/employer/job-listings/stage-durations', [RecruitingApplicationController::class, 'durationReport'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications']);

Route::get('/employer/job-listings/appeals', [ModerationAppealController::class, 'employerPage'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':listings']);

Route::post('/employer/job-listings/appeals/{decision}', [ModerationAppealController::class, 'submit'])->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':listings'])->whereNumber(['decision']);

Route::get('/admin/moderation-appeals', [ModerationAppealController::class, 'adminPage'])->middleware(['auth:sanctum']);

Route::post('/admin/moderation-appeals/{decision}', [ModerationAppealController::class, 'resolve'])->middleware(['auth:sanctum'])->whereNumber(['decision']);
Route::get('/admin/moderation-triage', [ModerationTriageController::class, 'index'])->middleware('auth:sanctum');
Route::put('/admin/moderation-triage/{kind}/{case}', [ModerationTriageController::class, 'update'])
    ->middleware('auth:sanctum')->whereIn('kind', ['report', 'appeal'])->whereNumber('case');
Route::get('/admin/moderation-triage/{kind}/{case}/history', [ModerationTriageController::class, 'history'])
    ->middleware('auth:sanctum')->whereIn('kind', ['report', 'appeal'])->whereNumber('case');

Route::get('/job-applications/inbox', [ApplicationMessageController::class, 'inbox'])
    ->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications']);

Route::prefix('job-applications/{jobApplication}/messages')
    ->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->group(function (): void {
        Route::get('/', [ApplicationMessageController::class, 'index'])->whereNumber('jobApplication');
        Route::post('/', [ApplicationMessageController::class, 'sendMessage'])->middleware('throttle:30,1')->whereNumber('jobApplication');
        Route::patch('/read', [ApplicationMessageController::class, 'markMessagesRead'])->whereNumber('jobApplication');
        Route::get('/{message}/attachment', [ApplicationMessageController::class, 'attachment'])->whereNumber(['jobApplication', 'message']);
    });

Route::prefix('jobseeker/applications')->middleware('auth:sanctum')->group(function (): void {
    Route::get('/', [JobApplicationController::class, 'jobseekerIndex']);
    Route::patch('/{jobApplication}/withdraw', [JobApplicationController::class, 'withdraw'])
        ->whereNumber('jobApplication');
    Route::patch('/{jobApplication}/offers/{offer}', [JobOfferController::class, 'respondToOffer'])
        ->whereNumber('jobApplication')->where('offer', '[a-f0-9]{32}');
});

Route::get('/jobseeker/career-profile', [CareerProfileController::class, 'show'])->middleware('auth:sanctum');
Route::prefix('jobseeker/online-resume')->middleware('auth:sanctum')->controller(CareerProfileController::class)->group(function (): void {
    Route::get('/', 'resume');
    Route::get('/photo', 'photo')->name('online-resume.photo');
    Route::post('/photo', 'savePhoto')->middleware('throttle:20,1,resume-photo');
    Route::delete('/photo', 'removePhoto');
    Route::put('/{section}', 'saveSection')->whereIn('section', OnlineResume::SECTIONS);
    Route::put('/{section}/{entry}', 'saveEntry')->whereIn('section', OnlineResume::LISTS)->whereUuid('entry');
    Route::delete('/{section}/{entry}', 'removeEntry')->whereIn('section', OnlineResume::LISTS)->whereUuid('entry');
});
Route::get('/jobseeker/profile-sharing', [SharedProfileController::class, 'sharing'])->middleware('auth:sanctum');
Route::put('/jobseeker/profile-sharing', [SharedProfileController::class, 'share'])->middleware('auth:sanctum');
// The limits have their own names, because unnamed ones share a single count per user.
Route::middleware(['auth:sanctum', EnsureEmailIsVerified::class])->controller(SharedProfileController::class)->group(function (): void {
    Route::get('/people', 'index')->middleware('throttle:60,1,people');
    Route::get('/people/{person}', 'show')->middleware('throttle:60,1,people')->whereNumber('person');
    Route::get('/people/{person}/photo', 'photo')->middleware('throttle:300,1,people-photo')->whereNumber('person')->name('people.photo');
    Route::get('/people/{person}/resume', 'sharedResume')->middleware('throttle:20,1,people-resume')->whereNumber('person');
    Route::middleware(RecruitingWorkspaceAccess::class.':applications')->group(function (): void {
        Route::get('/employer/people/{person}/messages', 'openJobs')->whereNumber('person');
        Route::post('/employer/people/{person}/messages', 'contactPerson')->middleware('throttle:30,60,people-contact')->whereNumber('person');
    });
});

Route::prefix('jobseeker/resumes')->middleware('auth:sanctum')->group(function (): void {
    Route::get('/', [SavedResumeController::class, 'index']);
    Route::post('/', [SavedResumeController::class, 'store']);
    Route::get('/{resume}/download', [SavedResumeController::class, 'download'])->whereNumber('resume');
    Route::delete('/{resume}', [SavedResumeController::class, 'destroy'])->whereNumber('resume');
});

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/jobseeker/dismissed', [DiscoveryController::class, 'dismissed']);
    Route::delete('/jobseeker/dismissed/{jobListing}', [DiscoveryController::class, 'restore'])->whereNumber('jobListing');
    Route::get('/jobseeker/recent', [DiscoveryController::class, 'recent']);
    Route::delete('/jobseeker/recent', [DiscoveryController::class, 'forget']);
    Route::put('/jobseeker/recent/{jobListing}', [DiscoveryController::class, 'visit'])->whereNumber('jobListing');
    Route::delete('/jobseeker/recent/{jobListing}', [DiscoveryController::class, 'forget'])->whereNumber('jobListing');
    Route::get('/jobseeker/activity-summary', [ActivityReportController::class, 'candidate']);
    Route::get('/jobseeker/notes', [DiscoveryController::class, 'notes']);
    Route::put('/jobseeker/notes/{jobListing}', [DiscoveryController::class, 'updateNote'])->whereNumber('jobListing');
    Route::get('/jobseeker/calendar', [DiscoveryController::class, 'calendar']);
    Route::get('/notifications/deferred', [NotificationController::class, 'deferred']);
    Route::match(['GET', 'PUT'], '/jobseeker/history-setting', [DiscoveryController::class, 'historySetting']);
    Route::get('/jobseeker/activity/{jobApplication}', [DiscoveryController::class, 'activity'])->whereNumber('jobApplication');
    Route::get('/jobseeker/recommendations', [DiscoveryController::class, 'index']);
    Route::delete('/jobseeker/recommendations/{jobListing}', [DiscoveryController::class, 'dismiss'])->whereNumber('jobListing');
});

Route::prefix('jobseeker/followed-companies')->middleware('auth:sanctum')->group(function (): void {
    Route::get('/', [CompanyFollowController::class, 'index']);
    Route::put('/{company}', [CompanyFollowController::class, 'store'])->whereNumber('company');
    Route::delete('/{company}', [CompanyFollowController::class, 'destroy'])->whereNumber('company');
});

Route::prefix('jobseeker/saved-jobs')->middleware('auth:sanctum')->group(function (): void {
    Route::get('/', [SavedJobListingController::class, 'index']);
    Route::post('/{jobListing}', [SavedJobListingController::class, 'store'])
        ->whereNumber('jobListing');
    Route::delete('/{jobListing}', [SavedJobListingController::class, 'destroy'])
        ->whereNumber('jobListing');
});

Route::prefix('jobseeker/saved-searches')->middleware('auth:sanctum')->group(function (): void {
    Route::get('/', [SavedJobSearchController::class, 'index']);
    Route::post('/', [SavedJobSearchController::class, 'store']);
    Route::patch('/{search}', [SavedJobSearchController::class, 'update'])->whereNumber('search');
    Route::put('/{search}', [SavedJobSearchController::class, 'replace'])->whereNumber('search');
    Route::delete('/{search}', [SavedJobSearchController::class, 'destroy'])->whereNumber('search');
});

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/employer/onboarding-template', [OnboardingTemplateController::class, 'show']);
    Route::put('/employer/onboarding-template', [OnboardingTemplateController::class, 'update']);
});

Route::get('/employer/company-profile', [CompanyProfileController::class, 'own'])->middleware('auth:sanctum');
Route::get('/employer/applications/assignees', [ApplicationAssignmentController::class, 'index'])
    ->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications']);
Route::put('/employer/applications/{jobApplication}/assignment', [ApplicationAssignmentController::class, 'assignRecruiter'])
    ->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->whereNumber('jobApplication');
Route::post('/employer/company-profile', [CompanyProfileController::class, 'save'])
    ->middleware(['auth:sanctum', EnsureEmailIsVerified::class]);

Route::prefix('employer/team')->middleware('auth:sanctum')->group(function (): void {
    Route::get('/activity', [RecruitingTeamController::class, 'activity']);
    Route::get('/', [RecruitingTeamController::class, 'index']);
    Route::post('/invitations', [RecruitingTeamController::class, 'invite'])->middleware(EnsureEmailIsVerified::class);
    Route::post('/invitations/accept', [RecruitingTeamController::class, 'acceptEmailInvitation'])
        ->middleware([EnsureEmailIsVerified::class, 'throttle:10,1']);
    Route::post('/invitations/{membership}/accept', [RecruitingTeamController::class, 'accept'])
        ->middleware(EnsureEmailIsVerified::class)->whereNumber('membership');
    Route::post('/invitations/{membership}/resend', [RecruitingTeamController::class, 'resend'])
        ->middleware([EnsureEmailIsVerified::class, 'throttle:10,1'])->whereNumber('membership');
    Route::patch('/members/{membership}', [RecruitingTeamController::class, 'update'])->whereNumber('membership');
    Route::delete('/members/{membership}', [RecruitingTeamController::class, 'revoke'])->whereNumber('membership');
});

Route::prefix('employer/job-listings')->middleware('auth:sanctum')->group(function (): void {
    Route::middleware(RecruitingWorkspaceAccess::class.':listings')->group(function (): void {
        Route::get('/templates', [JobListingTemplateController::class, 'index']);
        Route::get('/templates/{template}', [JobListingTemplateController::class, 'show'])->whereNumber('template');
        Route::patch('/templates/{template}', [JobListingTemplateController::class, 'rename'])->whereNumber('template');
        Route::delete('/templates/{template}', [JobListingTemplateController::class, 'destroy'])->whereNumber('template');
        Route::put('/{jobListing}/template', [JobListingTemplateController::class, 'store'])->whereNumber('jobListing');
    });
    Route::get('/hiring-report', [HiringReportController::class, 'workspaceHiringFunnel'])->middleware(RecruitingWorkspaceAccess::class.':applications');
    Route::get('/', [EmployerJobListingController::class, 'index'])->middleware(RecruitingWorkspaceAccess::class.':view');
    Route::get('/{jobListing}', [EmployerJobListingController::class, 'show'])->middleware(RecruitingWorkspaceAccess::class.':view')->whereNumber('jobListing');
    Route::get('/{jobListing}/applications', [JobApplicationController::class, 'index'])->middleware(RecruitingWorkspaceAccess::class.':applications')->whereNumber('jobListing');
    Route::get('/{jobListing}/comparison', [JobApplicationController::class, 'compare'])->middleware(RecruitingWorkspaceAccess::class.':applications')->whereNumber('jobListing');
    Route::get('/{jobListing}/hiring-report', [HiringReportController::class, 'hiringFunnel'])->middleware(RecruitingWorkspaceAccess::class.':applications')->whereNumber('jobListing');
    Route::post('/import', JobListingImportController::class)->middleware([RecruitingWorkspaceAccess::class.':listings', 'throttle:20,1']);
    Route::post('/', [EmployerJobListingController::class, 'store'])->middleware(RecruitingWorkspaceAccess::class.':listings');
    Route::put('/{jobListing}', [EmployerJobListingController::class, 'update'])->middleware(RecruitingWorkspaceAccess::class.':listings')->whereNumber('jobListing');
    Route::post('/{jobListing}/duplicate', [EmployerJobListingController::class, 'duplicate'])->middleware(RecruitingWorkspaceAccess::class.':listings')->whereNumber('jobListing');
    Route::get('/{jobListing}/rounds', [EmployerJobListingController::class, 'rounds'])->middleware(RecruitingWorkspaceAccess::class.':applications')->whereNumber('jobListing');
    Route::post('/{jobListing}/rounds', [EmployerJobListingController::class, 'startRound'])->middleware(RecruitingWorkspaceAccess::class.':listings')->whereNumber('jobListing');
    Route::post('/{jobListing}/publish', [EmployerJobListingController::class, 'publish'])
        ->middleware([EnsureEmailIsVerified::class, RecruitingWorkspaceAccess::class.':listings'])->whereNumber('jobListing');
    Route::post('/{jobListing}/keep-open', [EmployerJobListingController::class, 'keepOpen'])->middleware(RecruitingWorkspaceAccess::class.':listings')->whereNumber('jobListing');
    Route::post('/{jobListing}/close', [EmployerJobListingController::class, 'close'])->middleware(RecruitingWorkspaceAccess::class.':listings')->whereNumber('jobListing');
});

Route::patch('/employer/applications/{jobApplication}/status', [JobApplicationController::class, 'updateStatus'])
    ->middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])
    ->whereNumber('jobApplication');

Route::middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->group(function (): void {
    Route::get('/employer/workday/forecast', [RecruiterWorkdayController::class, 'forecast']);
    Route::get('/employer/workday/sla-trends', [RecruiterWorkdayController::class, 'trends']);
    Route::get('/employer/workday/reassignments', [RecruiterWorkdayController::class, 'plans']);
    Route::post('/employer/workday/reassignments', [RecruiterWorkdayController::class, 'schedule']);
    Route::delete('/employer/workday/reassignments/{plan}', [RecruiterWorkdayController::class, 'cancelPlan']);
    Route::post('/employer/workday/rebalance', [RecruiterWorkdayController::class, 'rebalance']);
    Route::get('/employer/workday/analytics/listings', [RecruiterWorkdayController::class, 'listings']);
    Route::get('/employer/workday/analytics/views', [ActivityReportController::class, 'jobViews']);
    Route::get('/employer/workday/analytics', [RecruiterWorkdayController::class, 'analytics']);
    Route::get('/employer/workday', RecruiterWorkdayController::class);
    Route::get('/employer/workday/availability', [RecruiterAvailabilityController::class, 'show']);
    Route::put('/employer/workday/availability', [RecruiterAvailabilityController::class, 'update']);
    Route::put('/employer/workday/stage-limits', [RecruiterWorkdayController::class, 'configure']);
    Route::put('/employer/workday/assignment', [RecruiterWorkdayController::class, 'assignment']);
    Route::get('/employer/message-templates', [RecruitingMessageTemplateController::class, 'index']);
    Route::put('/employer/message-templates', [RecruitingMessageTemplateController::class, 'store']);
    Route::get('/employer/applications/{jobApplication}/notes', [RecruiterNoteController::class, 'index'])
        ->whereNumber('jobApplication');
    Route::post('/employer/applications/{jobApplication}/notes', [RecruiterNoteController::class, 'storeRecruiterNote'])
        ->whereNumber('jobApplication');
    Route::post('/employer/applications/{jobApplication}/offers', [JobOfferController::class, 'sendOffer'])
        ->whereNumber('jobApplication');
    Route::patch('/employer/applications/{jobApplication}/offers/{offer}/revoke', [JobOfferController::class, 'revokeOffer'])
        ->whereNumber('jobApplication')->where('offer', '[a-f0-9]{32}');
    Route::post('/employer/applications/{jobApplication}/interviews', [InterviewController::class, 'store'])
        ->whereNumber('jobApplication');
    Route::get('/employer/interviews', [InterviewController::class, 'employerIndex']);
    Route::get('/employer/interviews/{interview}/feedback', [InterviewFeedbackController::class, 'index'])->whereNumber('interview');
    Route::post('/employer/interviews/{interview}/feedback', [InterviewFeedbackController::class, 'storeFeedback'])->whereNumber('interview');
    Route::patch('/employer/interviews/{interview}/reschedule', [InterviewController::class, 'reschedule'])
        ->whereNumber('interview');
    Route::patch('/employer/interviews/{interview}/cancel', [InterviewController::class, 'cancel'])
        ->whereNumber('interview');
    Route::patch('/employer/interviews/{interview}/complete', [InterviewController::class, 'complete'])
        ->whereNumber('interview');
    Route::patch('/employer/interviews/{interview}/no-show', [InterviewController::class, 'noShow'])
        ->whereNumber('interview');
    Route::patch('/employer/interviews/{interview}/reschedule-requests/{requestId}', [InterviewController::class, 'resolveReschedule'])
        ->whereNumber('interview')->where('requestId', '[a-f0-9]{32}');

});

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/jobseeker/interviews', [InterviewController::class, 'candidateIndex']);
    Route::patch('/jobseeker/interviews/{interview}/confirm', [InterviewController::class, 'confirm'])
        ->whereNumber('interview');
    Route::patch('/jobseeker/interviews/{interview}/decline', [InterviewController::class, 'decline'])
        ->whereNumber('interview');
    Route::post('/jobseeker/interviews/{interview}/reschedule-requests', [InterviewController::class, 'proposeReschedule'])
        ->whereNumber('interview');
});

Route::middleware('auth:sanctum')->controller(CandidatePlanningController::class)->group(function () {
    Route::get('/jobseeker/compare-offers', 'offers');
    Route::get('/jobseeker/goals', 'goals');
    Route::put('/jobseeker/goals', 'goals');
    Route::get('/offers/{offer}/extension', 'extension')->where('offer', '[a-f0-9]{32}');
    Route::post('/offers/{offer}/extension', 'extension')->where('offer', '[a-f0-9]{32}');
});
Route::middleware('auth:sanctum')->controller(TalentPoolController::class)->group(function () {
    Route::get('/jobseeker/consents', 'memberships');
    Route::put('/jobseeker/consents/{member}', 'manage')->whereNumber('member');
    Route::delete('/jobseeker/consents/{member}', 'manage')->whereNumber('member');
    Route::get('/jobseeker/applications/{jobApplication}/talent', 'consent')->whereNumber('jobApplication');
    Route::post('/jobseeker/applications/{jobApplication}/talent', 'consent')->whereNumber('jobApplication');
    Route::delete('/jobseeker/applications/{jobApplication}/talent', 'consent')->whereNumber('jobApplication');
    Route::middleware(RecruitingWorkspaceAccess::class.':applications')->group(function () {
        Route::get('/employer/talent', 'index');
        Route::put('/employer/talent/{member}', 'update')->whereNumber('member');
        Route::post('/employer/talent/{member}/invite', 'update')->whereNumber('member');
    });
});

Route::middleware('auth:sanctum')->controller(TalentResponsesController::class)->group(function () {
    Route::get('/jobseeker/invitations', 'index');
    Route::put('/jobseeker/invitations/{member}/{listing}', 'decide')->whereNumber(['member', 'listing']);
    Route::get('/employer/talent/invitations', 'index')->middleware(RecruitingWorkspaceAccess::class.':applications');
    Route::put('/employer/talent/invitations/{member}/{listing}', 'decide')->whereNumber(['member', 'listing'])->middleware(RecruitingWorkspaceAccess::class.':applications');
});

Route::middleware('auth:sanctum')->controller(PlanningPreferencesController::class)->group(function () {
    Route::get('/jobseeker/planning-preferences', 'handle');
    Route::put('/jobseeker/planning-preferences', 'handle');
});

Route::middleware('auth:sanctum')->controller(RubricLibraryController::class)->group(function () {
    Route::match(['get', 'post'], '/employer/interviews/rubric-library', 'library')->middleware(RecruitingWorkspaceAccess::class.':applications');
    Route::post('/employer/interviews/rubric-library/{template}/restore', 'restore')->whereNumber('template')->middleware(RecruitingWorkspaceAccess::class.':applications');
});

Route::middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->controller(RecruiterFilterController::class)->group(function () {
    Route::match(['get', 'post'], '/employer/workday/filters', 'presets');
    Route::match(['patch', 'delete'], '/employer/workday/filters/{preset}', 'presets')->whereNumber('preset');
});

Route::middleware(['auth:sanctum', RecruitingWorkspaceAccess::class.':applications'])->controller(RecruiterFollowUpController::class)->group(function () {
    Route::get('/employer/workday/follow-ups', 'index');
    Route::post('/employer/workday/follow-ups', 'createFollowUp');
    Route::patch('/employer/workday/follow-ups/{task}', 'completeFollowUp')->whereNumber('task');
});
