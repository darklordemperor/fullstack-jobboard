<?php

use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

test('a hiring report counts unique applications in the Thailand submission cohort', function () {
    $job = JobListing::factory()->closed()->create();
    $hired = JobApplication::factory()->for($job, 'jobListing')->create([
        'status' => JobApplicationStatus::Hired,
        'created_at' => '2026-12-01 17:00:00',
        'status_changed_at' => '2026-12-03 17:00:00',
        'source' => 'campaign:university-fair',
    ]);
    JobApplication::factory()->for($job, 'jobListing')->create([
        'status' => JobApplicationStatus::Shortlisted,
        'created_at' => '2026-12-02 16:59:59',
        'source' => 'search',
    ]);
    JobApplication::factory()->for($job, 'jobListing')->create([
        'status' => JobApplicationStatus::Rejected,
        'created_at' => '2026-12-02 17:00:00',
    ]);
    DB::table('job_application_timeline_events')->insert([
        'job_application_id' => $hired->id,
        'type' => 'application_reviewing',
        'occurred_at' => '2026-12-01 18:00:00',
    ]);
    Interview::factory()->for($hired, 'jobApplication')->count(2)->create(['created_at' => '2026-12-01 19:00:00']);
    foreach (['revoked', 'accepted'] as $status) {
        DB::table('job_offers')->insert([
            'job_application_id' => $hired->id,
            'offer_key' => bin2hex(random_bytes(16)),
            'terms' => 'Offer terms',
            'status' => $status,
            'sent_at' => '2026-12-02 10:00:00',
            'resolved_at' => '2026-12-03 17:00:00',
        ]);
    }
    $endpoint = "/api/v1/employer/job-listings/{$job->id}/hiring-report";
    $this->getJson($endpoint)->assertUnauthorized();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($endpoint)->assertForbidden();
    Sanctum::actingAs($job->employer);

    $this->getJson("{$endpoint}?from=2026-12-02&to=2026-12-01")->assertJsonValidationErrors('to');
    $this->getJson("{$endpoint}?from=2026-12-02&to=2026-12-02")->assertOk()
        ->assertJsonPath('data.listing.id', $job->id)
        ->assertJsonPath('data.stages', [
            'applications' => 2, 'reviewed' => 1, 'shortlisted' => 2, 'interviews' => 1,
            'offers' => 1, 'hires' => 1, 'rejections' => 0, 'withdrawals' => 0,
        ])
        ->assertJsonPath('data.conversion', [
            'applicationToShortlist' => 100, 'shortlistToInterview' => 50, 'interviewToOffer' => 100, 'offerToHire' => 100,
        ])
        ->assertJsonFragment(['source' => 'campaign:university-fair', 'applications' => 1])
        ->assertJsonFragment(['source' => 'search', 'applications' => 1])
        ->assertJsonPath('data.averageDaysToHire', 2);
    $this->getJson($endpoint)->assertOk()->assertJsonPath('data.stages.rejections', 1);
    $this->getJson("{$endpoint}?from=2026-12-10")->assertOk()->assertJsonPath('data.stages.applications', 0)
        ->assertJsonPath('data.averageDaysToHire', null)
        ->assertJsonPath('data.conversion.offerToHire', null);

    $anotherListing = JobListing::factory()->for($job->employer, 'employer')->published()->create();
    JobApplication::factory()->for($anotherListing, 'jobListing')->create(['created_at' => '2026-12-02 12:00:00']);
    JobApplication::factory()->create(['created_at' => '2026-12-02 13:00:00']);
    $workspace = '/api/v1/employer/job-listings/hiring-report?from=2026-12-02&to=2026-12-02';
    $this->getJson($workspace)->assertOk()
        ->assertJsonPath('data.stages.applications', 3)
        ->assertJsonPath('data.stages.hires', 1)
        ->assertJsonPath('data.averageDaysToHire', 2);
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson($workspace)->assertForbidden();
});
