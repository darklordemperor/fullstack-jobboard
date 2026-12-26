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
    $resume = '/api/v1/jobseeker/online-resume';
    $skills = ['items' => [['name' => 'TypeScript', 'level' => 'advanced'], ['name' => 'Web accessibility', 'level' => null]]];
    $selected = ['skills' => $profile['skills'], 'sections' => ['skills']];
    $snapshot = ['skills' => $profile['skills'], 'experience' => null, 'portfolioUrl' => null, 'resume' => ['skills' => $skills['items']]];

    $this->getJson($path)->assertUnauthorized();
    Sanctum::actingAs($employer);
    $this->getJson($path)->assertForbidden();
    $this->putJson("$resume/skills", $skills)->assertForbidden();

    Sanctum::actingAs($candidate);
    $this->getJson($path)->assertOk()->assertJsonPath('data', null);
    $this->putJson("$resume/skills", ['items' => [['name' => 'SQL'], ['name' => 'sql']]])->assertJsonValidationErrors('items.1.name');
    $this->putJson("$resume/skills", $skills)->assertOk();
    $this->putJson("$resume/about", ['goals' => [], 'text' => $profile['experience']])->assertOk();
    $this->putJson("$resume/personal", ['portfolioUrl' => $profile['portfolioUrl']])->assertOk();
    $this->getJson($path)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data', $profile + ['resume' => ['about' => ['text' => $profile['experience']], 'skills' => $skills['items']]]);
    $this->postJson($draft, ['coverLetter' => $letter, 'careerProfile' => $selected])
        ->assertOk()->assertJsonPath('data.careerProfile', $snapshot);

    Sanctum::actingAs($other);
    $this->getJson($path)->assertOk()->assertJsonPath('data', null);
    $this->getJson($draft)->assertOk()->assertJsonPath('data', null);

    Sanctum::actingAs($candidate);
    $this->putJson("$resume/about", ['goals' => [], 'text' => 'New private experience'])->assertOk();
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
