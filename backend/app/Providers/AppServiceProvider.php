<?php

namespace App\Providers;

use App\Application\Admin\Contracts\AdminActionTransaction;
use App\Application\Auth\Contracts\AuthSession;
use App\Application\Auth\Contracts\PasswordHasher;
use App\Application\Auth\Contracts\TwoFactorVerifier;
use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Application\Interviews\UseCases\CoordinateApplicationInterviews;
use App\Application\JobApplications\Contracts\ApplicationInterviews;
use App\Application\JobApplications\Contracts\CandidateAccountClosure;
use App\Application\JobApplications\Contracts\EmployerAccountClosure;
use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Application\JobListings\Contracts\KeywordSuggester;
use App\Application\JobListings\Contracts\NewJobAnnouncer;
use App\Application\JobListings\Contracts\SavedJobSearchDigestNotifier;
use App\Domain\Admin\Repositories\AdminAuditLogRepository;
use App\Domain\Admin\Repositories\AdminDashboardRepository;
use App\Domain\Admin\Repositories\OperationsRepository;
use App\Domain\Auth\Repositories\UserRepository;
use App\Domain\Interviews\Repositories\InterviewFeedbackRepository;
use App\Domain\Interviews\Repositories\InterviewRepository;
use App\Domain\JobApplications\Repositories\ApplicationMessageRepository;
use App\Domain\JobApplications\Repositories\CandidateComparison;
use App\Domain\JobApplications\Repositories\CareerProfileRepository;
use App\Domain\JobApplications\Repositories\InterviewChoices;
use App\Domain\JobApplications\Repositories\InterviewScorecards;
use App\Domain\JobApplications\Repositories\JobApplicationDraftRepository;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobApplications\Repositories\JobApplicationTimeline;
use App\Domain\JobApplications\Repositories\JobHiringFunnelRepository;
use App\Domain\JobApplications\Repositories\ModerationAppeals;
use App\Domain\JobApplications\Repositories\OfferApprovals;
use App\Domain\JobApplications\Repositories\OnboardingChecklist;
use App\Domain\JobApplications\Repositories\RecruiterNoteRepository;
use App\Domain\JobApplications\Repositories\SavedResumeRepository;
use App\Domain\JobApplications\Repositories\SharedProfileRepository;
use App\Domain\JobApplications\Repositories\StageDurationReport;
use App\Domain\JobListings\Repositories\CompanyFollowRepository;
use App\Domain\JobListings\Repositories\CompanyProfileRepository;
use App\Domain\JobListings\Repositories\JobListingModerationRepository;
use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Domain\JobListings\Repositories\JobListingRounds;
use App\Domain\JobListings\Repositories\JobListingTemplates;
use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Domain\JobListings\Repositories\SavedJobListingRepository;
use App\Domain\JobListings\Repositories\SavedJobSearchRepository;
use App\Domain\JobListings\Services\RecruitingInvitationMailer;
use App\Infrastructure\Auth\LaravelAuthSession;
use App\Infrastructure\Auth\TwoFactorAuthentication;
use App\Infrastructure\Mail\LaravelRecruitingInvitationMailer;
use App\Infrastructure\Monitoring\ProductionMonitor;
use App\Infrastructure\Notifications\IdempotentDatabaseChannel;
use App\Infrastructure\Notifications\LaravelInterviewNotifier;
use App\Infrastructure\Notifications\LaravelJobApplicationNotifier;
use App\Infrastructure\Notifications\LaravelSavedJobSearchDigestNotifier;
use App\Infrastructure\Notifications\QueuedNewJobAnnouncer;
use App\Infrastructure\Persistence\Eloquent\EloquentAdminAuditLogRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentAdminDashboardRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentApplicationMessageRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentCandidateAccountClosure;
use App\Infrastructure\Persistence\Eloquent\EloquentCandidateComparison;
use App\Infrastructure\Persistence\Eloquent\EloquentCareerProfileRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentCompanyFollowRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentCompanyProfileRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentEmployerAccountClosure;
use App\Infrastructure\Persistence\Eloquent\EloquentInterviewChoices;
use App\Infrastructure\Persistence\Eloquent\EloquentInterviewFeedbackRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentInterviewRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentInterviewScorecards;
use App\Infrastructure\Persistence\Eloquent\EloquentJobApplicationDraftRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentJobApplicationRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentJobApplicationTimeline;
use App\Infrastructure\Persistence\Eloquent\EloquentJobHiringFunnelRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentJobListingModerationRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentJobListingRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentJobListingRounds;
use App\Infrastructure\Persistence\Eloquent\EloquentJobListingTemplates;
use App\Infrastructure\Persistence\Eloquent\EloquentModerationAppeals;
use App\Infrastructure\Persistence\Eloquent\EloquentOfferApprovals;
use App\Infrastructure\Persistence\Eloquent\EloquentOnboardingChecklist;
use App\Infrastructure\Persistence\Eloquent\EloquentOperationsRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentRecruiterNoteRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentRecruitingTeamRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentSavedJobListingRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentSavedJobSearchRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentSavedResumeRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentSharedProfileRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentStageDurationReport;
use App\Infrastructure\Persistence\Eloquent\EloquentUserRepository;
use App\Infrastructure\Persistence\Eloquent\JobKeywords;
use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use App\Infrastructure\Security\LaravelPasswordHasher;
use App\Infrastructure\Storage\LaravelResumeStorage;
use App\Infrastructure\Transactions\LaravelAdminActionTransaction;
use App\Infrastructure\Transactions\LaravelJobApplicationTransaction;
use App\Models\JobListing;
use App\Models\User;
use App\Support\SystemClock;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Notifications\Channels\DatabaseChannel;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Psr\Clock\ClockInterface;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        ProductionMonitor::useMonitoredConnections();

        $this->app->bind(ApplicationMessageRepository::class, EloquentApplicationMessageRepository::class);
        $this->app->bind(ModerationAppeals::class, EloquentModerationAppeals::class);
        $this->app->bind(StageDurationReport::class, EloquentStageDurationReport::class);
        $this->app->bind(OnboardingChecklist::class, EloquentOnboardingChecklist::class);
        $this->app->bind(CandidateAccountClosure::class, EloquentCandidateAccountClosure::class);
        $this->app->bind(EmployerAccountClosure::class, EloquentEmployerAccountClosure::class);
        $this->app->bind(OfferApprovals::class, EloquentOfferApprovals::class);
        $this->app->bind(InterviewScorecards::class, EloquentInterviewScorecards::class);
        $this->app->bind(InterviewChoices::class, EloquentInterviewChoices::class);
        $this->app->bind(CandidateComparison::class, EloquentCandidateComparison::class);
        $this->app->bind(InterviewFeedbackRepository::class, EloquentInterviewFeedbackRepository::class);
        $this->app->bind(SavedJobSearchRepository::class, EloquentSavedJobSearchRepository::class);
        $this->app->bind(KeywordSuggester::class, JobKeywords::class);
        $this->app->bind(NewJobAnnouncer::class, QueuedNewJobAnnouncer::class);
        $this->app->bind(CompanyFollowRepository::class, EloquentCompanyFollowRepository::class);
        $this->app->bind(SharedProfileRepository::class, EloquentSharedProfileRepository::class);
        $this->app->bind(SavedJobSearchDigestNotifier::class, LaravelSavedJobSearchDigestNotifier::class);
        $this->app->bind(AdminAuditLogRepository::class, EloquentAdminAuditLogRepository::class);
        $this->app->bind(AdminDashboardRepository::class, EloquentAdminDashboardRepository::class);
        $this->app->bind(OperationsRepository::class, EloquentOperationsRepository::class);
        $this->app->bind(AdminActionTransaction::class, LaravelAdminActionTransaction::class);
        $this->app->bind(JobApplicationTransaction::class, LaravelJobApplicationTransaction::class);
        $this->app->bind(ClockInterface::class, SystemClock::class);
        $this->app->bind(UserRepository::class, EloquentUserRepository::class);
        $this->app->bind(JobApplicationRepository::class, EloquentJobApplicationRepository::class);
        $this->app->bind(JobApplicationDraftRepository::class, EloquentJobApplicationDraftRepository::class);
        $this->app->bind(CareerProfileRepository::class, EloquentCareerProfileRepository::class);
        $this->app->bind(SavedResumeRepository::class, EloquentSavedResumeRepository::class);
        $this->app->bind(JobApplicationTimeline::class, EloquentJobApplicationTimeline::class);
        $this->app->bind(JobHiringFunnelRepository::class, EloquentJobHiringFunnelRepository::class);
        $this->app->bind(RecruiterNoteRepository::class, EloquentRecruiterNoteRepository::class);
        $this->app->bind(JobListingRepository::class, EloquentJobListingRepository::class);
        $this->app->bind(JobListingRounds::class, EloquentJobListingRounds::class);
        $this->app->bind(JobListingTemplates::class, EloquentJobListingTemplates::class);
        $this->app->bind(CompanyProfileRepository::class, EloquentCompanyProfileRepository::class);
        $this->app->bind(RecruitingTeamRepository::class, EloquentRecruitingTeamRepository::class);
        $this->app->bind(RecruitingInvitationMailer::class, LaravelRecruitingInvitationMailer::class);
        $this->app->bind(JobListingModerationRepository::class, EloquentJobListingModerationRepository::class);
        $this->app->bind(SavedJobListingRepository::class, EloquentSavedJobListingRepository::class);
        $this->app->bind(InterviewRepository::class, EloquentInterviewRepository::class);
        $this->app->bind(PasswordHasher::class, LaravelPasswordHasher::class);
        $this->app->bind(TwoFactorVerifier::class, TwoFactorAuthentication::class);
        $this->app->bind(ResumeStorage::class, LaravelResumeStorage::class);
        $this->app->bind(JobApplicationNotifier::class, LaravelJobApplicationNotifier::class);
        $this->app->bind(InterviewNotifier::class, LaravelInterviewNotifier::class);
        $this->app->bind(ApplicationInterviews::class, CoordinateApplicationInterviews::class);
        $this->app->bind(DatabaseChannel::class, IdempotentDatabaseChannel::class);
        $this->app->scoped(AuthSession::class, LaravelAuthSession::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Model::preventLazyLoading(! $this->app->isProduction());

        $invalidate = JobRecommendations::invalidate(...);
        JobListing::saved($invalidate);
        JobListing::deleted($invalidate);
        User::updated(static function ($user) use ($invalidate) {
            if ($user->wasChanged('suspended_at')) {
                $invalidate();
            }
        });
        $this->app->make(ProductionMonitor::class)->listen();

        RateLimiter::for('login', function (Request $request) {
            $email = (string) $request->input('email');

            return Limit::perMinute(5)->by($email.'|'.$request->ip());
        });

        RateLimiter::for('register', function (Request $request) {
            return Limit::perMinute(5)->by((string) $request->ip());
        });

        RateLimiter::for('account-recovery', function (Request $request): array {
            $address = $request->input('email');
            $email = is_string($address) ? Str::lower(trim($address)) : '';
            $ip = $request->ip();

            return [
                Limit::perMinute(20)->by("ip:{$ip}"),
                Limit::perMinute(5)->by("action:{$request->path()}|{$email}|{$ip}"),
            ];
        });
    }
}
