<?php

use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobApplications\Repositories\JobApplicationTimeline;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

it('groups completed stages by Bangkok entry and applies only limits already in force', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($owner);
    $listing = JobListing::factory()->create(['employer_id' => $owner->id]);
    $a = JobApplication::factory()->create(['job_listing_id' => $listing->id, 'assigned_recruiter_id' => $owner->id]);
    $path = '/api/v1/employer/workday/';
    foreach ([1, 8] as $days) {
        $this->travelTo(now()->setDate(2026, 1, $days)->startOfDay());
        $this->putJson($path.'stage-limits', array_fill_keys(['submitted', 'reviewing', 'shortlisted'], $days))->assertOk();
    }
    foreach (['submitted' => '2025-12-31', 'reviewing' => '2026-01-04 18:00', 'shortlisted' => '2026-01-09', 'hired' => '2026-01-10'] as $stage => $time) {
        DB::table('job_application_timeline_events')->insert(['job_application_id' => $a->id, 'type' => 'application_'.$stage, 'occurred_at' => $time]);
    }
    $url = $path.'sla-trends?period=';
    $this->getJson($url.'week&recruiter='.$owner->id)->assertOk()->assertJsonCount(3, 'data.rows')->assertJsonPath('data.rows.0.entryRecorded', false)->assertJsonPath('data.rows.0.period', '2026-01-05')->assertJsonPath('data.rows.0.compliance', 100)->assertJsonPath('data.rows.1.delayed', 1)->assertJsonPath('data.rows.2.compliance', null);
    $this->getJson($url.'month')->assertJsonPath('data.rows.0.period', '2026-01');
    $this->getJson($url.'month&listing=98765')->assertJsonCount(0, 'data.rows');
    $this->getJson($url.'day')->assertUnprocessable();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($url.'month')->assertJsonCount(0, 'data.rows');
});

it('keeps stage entry owners when an assignment changes or clears', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($owner);
    $listing = JobListing::factory()->create(['employer_id' => $owner->id]);
    $a = JobApplication::factory()->create(['job_listing_id' => $listing->id]);
    $timeline = app(JobApplicationTimeline::class);
    $repo = app(JobApplicationRepository::class);
    $timeline->record($a->id, 'application_submitted', now()->subDays(2)->toImmutable());
    foreach (range(1, 2) as $attempt) {
        expect($repo->assignRecruiter($a->id, $owner->id, $owner->id, $owner->id))->toBeTrue();
    }
    $timeline->record($a->id, 'application_reviewing', now()->subDay()->toImmutable());
    $repo->assignRecruiter($a->id, $owner->id, $owner->id, null);
    $timeline->record($a->id, 'application_rejected', now()->toImmutable());
    $this->assertDatabaseCount('application_assignments', 2);
    $this->assertDatabaseHas('application_assignments', ['actor_id' => $owner->id, 'from_id' => $owner->id, 'to_id' => null, 'reason' => 'manual']);
    $rows = collect($this->getJson('/api/v1/employer/workday/sla-trends?period=week')->assertOk()->json('data.rows'))->keyBy('stage');
    expect($rows['submitted']['entryRecorded'])->toBeTrue()->and($rows['submitted']['entryRecruiterId'])->toBeNull()
        ->and($rows['reviewing']['entryRecruiter'])->toBe($owner->name)->and($rows['reviewing']['recruiterId'])->toBeNull();
});
