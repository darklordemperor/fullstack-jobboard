<?php

namespace Database\Seeders;

use App\Domain\Admin\Enums\MonitoredScheduledTask;
use App\Domain\Admin\Repositories\OperationsRepository;
use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobListings\Repositories\SavedJobSearchRepository;
use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\NewJobApplicationNotification;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

class BrowserTestSeeder extends Seeder
{
    public function run(): void
    {
        fake()->seed(20261206);
        $this->call(DatabaseSeeder::class);

        $employer = User::query()->where('email', 'employer@jobboard.com')->firstOrFail();
        $job = $employer->jobListings()->oldest('id')->firstOrFail();
        $recruiter = User::factory()->create([
            'name' => 'Recruiting Test Member',
            'email' => 'recruiter-team@jobboard.test',
            'role' => 'employer',
        ]);
        User::factory()->create([
            'name' => 'Invited Test Recruiter',
            'email' => 'email-invitation@jobboard.test',
            'role' => 'employer',
        ]);
        $candidate = User::factory()->create([
            'name' => 'Interview Outcome Candidate',
            'email' => 'interview-outcome@jobboard.test',
            'role' => 'jobseeker',
        ]);
        $personalJob = JobListing::factory()->for($recruiter, 'employer')->closed()->create(['title' => 'Recruiter personal role']);
        $personalApplication = JobApplication::factory()->for($personalJob, 'jobListing')->for($candidate, 'applicant')->create();
        $recruiter->notifyNow(new NewJobApplicationNotification($candidate->name, $personalJob->title, $personalApplication->id), ['database']);
        $application = JobApplication::factory()->for($job, 'jobListing')->for($candidate, 'applicant')
            ->status(JobApplicationStatus::Shortlisted)->create();

        $pipelineCandidate = User::factory()->create([
            'name' => 'Pipeline Review Candidate',
            'email' => 'pipeline-review@jobboard.test',
            'role' => 'jobseeker',
        ]);
        JobApplication::factory()->for($job, 'jobListing')->for($pipelineCandidate, 'applicant')
            ->status(JobApplicationStatus::Submitted)->create();

        Interview::factory()->for($application)->create([
            'scheduled_at' => now()->subHours(2),
            'status' => InterviewStatus::Confirmed,
            'confirmed_at' => now()->subDay(),
        ]);

        foreach ([1, 2] as $number) {
            User::factory()->create([
                'name' => "Hiring Target Candidate {$number}",
                'email' => "hiring-target-{$number}@jobboard.test",
                'role' => 'jobseeker',
            ]);
        }

        $subscriber = User::factory()->create([
            'name' => 'Saved Search Candidate',
            'email' => 'saved-search@jobboard.test',
            'role' => 'jobseeker',
        ]);
        User::factory()->create([
            'name' => 'Career Profile Candidate',
            'email' => 'career-profile@jobboard.test',
            'role' => 'jobseeker',
        ]);
        User::factory()->create([
            'name' => 'Thai Language Candidate',
            'email' => 'thai-language@jobboard.test',
            'role' => 'jobseeker',
        ]);
        app(SavedJobSearchRepository::class)->create(
            $subscriber->id,
            'Daily fixture search',
            ['keyword' => $job->title, 'location' => $job->location],
            $job->published_at->modify('-1 second')->toDateTimeImmutable(),
        );
        $operations = app(OperationsRepository::class);
        $failedRun = $operations->start(MonitoredScheduledTask::SavedSearchDigest, now()->toDateTimeImmutable());
        $exitCode = Artisan::call('jobs:saved-search-digests');
        if ($exitCode !== 0 || ! str_contains(Artisan::output(), 'Saved search digests sent 1, failed 0.')) {
            throw new \RuntimeException('The browser test digest fixture could not be delivered.');
        }

        $retryCandidate = User::factory()->create([
            'name' => 'Digest Retry Candidate',
            'email' => 'digest-retry@jobboard.test',
            'role' => 'jobseeker',
        ]);
        $failedSearch = app(SavedJobSearchRepository::class)->create(
            $retryCandidate->id,
            'Digest retry fixture',
            ['keyword' => $job->title, 'location' => $job->location],
            $job->published_at->modify('-1 second')->toDateTimeImmutable(),
        );
        $operations->finish($failedRun, now()->toDateTimeImmutable(), 0, 1, [$failedSearch->id]);
        $workflowOwner = User::factory()->create(['role' => 'employer', 'name' => 'Workflow Owner', 'email' => 'workflow-owner@jobboard.test']);
        $workflowMember = User::factory()->create(['role' => 'employer', 'email' => 'workflow-member@jobboard.test']);
        $workflowCandidate = User::factory()->create(['role' => 'jobseeker', 'email' => 'workflow-candidate@jobboard.test']);
        $workflowListing = JobListing::factory()->for($workflowOwner, 'employer')->closed()->create(['title' => 'Workflow test vacancy']);
        JobApplication::factory()->for($workflowListing, 'jobListing')->for($workflowCandidate, 'applicant')->status(JobApplicationStatus::Shortlisted)->create();
        DB::table('recruiting_team_members')->insert(['owner_id' => $workflowOwner->id, 'member_id' => $workflowMember->id, 'invited_email' => $workflowMember->email, 'status' => 'active', 'manage_listings' => false, 'manage_applications' => true]);
        foreach (['chromium', 'firefox', 'webkit'] as $browser) {
            $owner = User::factory()->create(['role' => 'employer', 'email' => "report-$browser@jobboard.test"]);
            $user = User::factory()->create(['role' => 'jobseeker', 'email' => "calendar-$browser@jobboard.test"]);
            $listing = JobListing::factory()->for($owner, 'employer')->closed()->create(['title' => "Calendar $browser"]);
            $application = JobApplication::factory()->for($listing, 'jobListing')->for($user, 'applicant')->status(JobApplicationStatus::Shortlisted)->create(['created_at' => now()->subDay()]);
            DB::table('saved_job_listings')->insert(['user_id' => $user->id, 'job_listing_id' => $listing->id]);
            DB::table('interviews')->insert(['job_application_id' => $application->id, 'employer_id' => $owner->id, 'candidate_id' => $user->id, 'scheduled_at' => now('UTC')->addDays(3), 'duration_minutes' => 30, 'timezone' => 'Asia/Bangkok', 'location' => 'Remote', 'status' => 'scheduled', 'created_at' => now(), 'updated_at' => now()]);
            foreach (['failed', 'pending'] as $status) {
                DB::table('notification_deferrals')->insert(['user_id' => $user->id, 'notice' => 'Example-'.$status, 'channel' => 'email', 'outcome' => $status, 'delivery_key' => hash('sha256', $browser.$status), 'resume_at' => '2026-12-01 17:00:00', 'failed_at' => $status === 'failed' ? '2026-12-01 17:01:00' : null]);
            }
        }
    }
}
