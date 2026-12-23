<?php

use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\Interview;
use App\Models\JobApplication;
use Laravel\Sanctum\Sanctum;

test('an expired interview choice is hidden and cannot be booked directly', function (): void {
    $this->freezeTime();
    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $path = "/api/v1/job-applications/{$application->id}/times";
    Sanctum::actingAs($application->jobListing->employer);
    $choice = $this->postJson($path, [
        'times' => [now()->addHour()->toIso8601String()],
        'minutes' => 30,
        'location' => 'Video',
    ])->assertOk()->json('data.0.id');

    $this->travel(2)->hours();
    Sanctum::actingAs($application->applicant);
    $this->getJson($path)->assertOk()->assertJsonCount(0, 'data');
    $this->postJson("$path/$choice")->assertConflict();
    $this->assertDatabaseCount('interviews', 0);
    $this->assertDatabaseHas('interview_choices', ['id' => $choice, 'interview_id' => null]);
});

test('an interview conflict hides and rejects a choice for a shared participant', function (string $participant): void {
    $this->freezeTime();
    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $path = "/api/v1/job-applications/{$application->id}/times";
    $start = now()->addDay();
    Sanctum::actingAs($application->jobListing->employer);
    $choices = $this->postJson($path, [
        'times' => [$start->toIso8601String(), $start->copy()->addHours(2)->toIso8601String()],
        'minutes' => 30,
        'location' => 'Video',
    ])->assertOk()->json('data');

    $other = $participant === 'employer'
        ? JobApplication::factory()->for($application->jobListing)->create()
        : JobApplication::factory()->for($application->applicant, 'applicant')->create();
    Interview::factory()->for($other)->create(['scheduled_at' => $start->copy()->addMinutes(15)]);

    Sanctum::actingAs($application->applicant);
    $this->getJson($path)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $choices[1]['id']);
    $this->postJson("$path/{$choices[0]['id']}")->assertConflict();
    $this->assertDatabaseCount('interviews', 1);
    $this->assertDatabaseHas('interview_choices', ['id' => $choices[0]['id'], 'interview_id' => null]);
})->with(['employer', 'candidate']);

test('repeating a booking returns the same interview and a second active choice is rejected', function (): void {
    $this->freezeTime();
    $application = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $path = "/api/v1/job-applications/{$application->id}/times";
    Sanctum::actingAs($application->jobListing->employer);
    $choices = $this->postJson($path, [
        'times' => [now()->addDay()->toIso8601String(), now()->addDays(2)->toIso8601String()],
        'minutes' => 30,
        'location' => 'Video',
    ])->assertOk()->json('data');

    Sanctum::actingAs($application->applicant);
    $booking = "$path/{$choices[0]['id']}";
    $interview = $this->postJson($booking)->assertOk()->json('data.interviewId');
    $this->postJson($booking)->assertOk()->assertJsonPath('data.interviewId', $interview);
    $this->postJson("$path/{$choices[1]['id']}")->assertConflict();
    $this->assertDatabaseCount('interviews', 1);
    $this->assertDatabaseHas('interview_choices', ['id' => $choices[0]['id'], 'interview_id' => $interview]);
    $this->assertDatabaseHas('interview_choices', ['id' => $choices[1]['id'], 'interview_id' => null]);
});
