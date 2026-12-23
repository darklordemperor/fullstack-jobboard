<?php

use App\Models\JobListing;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('career profiles are private and the application preserves only the selected career information', function () {
    $path = '/api/v1/jobseeker/career-profile';
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $other = User::factory()->create(['role' => 'jobseeker']);
    $employer = User::factory()->create(['role' => 'employer']);
    $listing = JobListing::factory()->for($employer, 'employer')->published()->create();
    $draft = "/api/v1/job-listings/{$listing->id}/application-draft";
    $submit = "/api/v1/job-listings/{$listing->id}/applications";
    $letter = 'I have led front-end projects and built accessible job search tools for different teams.';
    $profile = [
        'skills' => ['TypeScript', 'Web accessibility'],
        'experience' => 'Five years building accessible tools.',
        'portfolioUrl' => 'https://example.com/portfolio',
    ];
    $selected = ['skills' => $profile['skills']];
    $snapshot = $selected + ['experience' => null, 'portfolioUrl' => null];

    $this->getJson($path)->assertUnauthorized();
    Sanctum::actingAs($employer);
    $this->getJson($path)->assertForbidden();
    $this->putJson($path, $profile)->assertForbidden();

    Sanctum::actingAs($candidate);
    $this->getJson($path)->assertOk()->assertJsonPath('data', null);
    $this->putJson($path, ['skills' => ['SQL', 'sql']])->assertJsonValidationErrors('skills.1');
    $this->putJson($path, $profile)->assertOk()->assertJsonPath('data', $profile);
    $this->getJson($path)->assertOk()->assertHeader('Cache-Control', 'no-store, private')->assertJsonPath('data', $profile);
    $this->postJson($draft, ['coverLetter' => $letter, 'careerProfile' => $selected])
        ->assertOk()->assertJsonPath('data.careerProfile', $snapshot);

    Sanctum::actingAs($other);
    $this->getJson($path)->assertOk()->assertJsonPath('data', null);
    $this->getJson($draft)->assertOk()->assertJsonPath('data', null);

    Sanctum::actingAs($candidate);
    $this->putJson($path, ['skills' => ['Go'], 'experience' => 'New private experience'])->assertOk();
    $this->getJson($draft)->assertOk()->assertJsonPath('data.careerProfile', $snapshot);
    $applicationId = $this->postJson($submit, ['coverLetter' => $letter, 'careerProfile' => $selected])
        ->assertCreated()->assertJsonPath('data.careerProfile', $snapshot)->json('data.id');
    $this->getJson($draft)->assertOk()->assertJsonPath('data', null);

    Sanctum::actingAs($employer);
    $application = "/api/v1/job-applications/{$applicationId}";
    $this->getJson($application)->assertOk()->assertJsonPath('data.application.careerProfile', $snapshot)
        ->assertDontSee($profile['experience'])->assertDontSee('New private experience');
    Sanctum::actingAs($other);
    $this->getJson($application)->assertForbidden();
});
