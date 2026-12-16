<?php

use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('question edits invalidate stale answers and submitted applications keep their original questions', function () {
    $employer = User::factory()->create(['role' => 'employer']);
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $listings = '/api/v1/employer/job-listings';
    $input = [
        'title' => 'Platform engineer',
        'description' => 'Build and maintain the platform alongside an accessible and supportive engineering team.',
        'location' => 'Bangkok',
        'employmentType' => 'full_time',
        'category' => 'IT',
        'salaryMinimum' => 45000,
        'salaryMaximum' => 85000,
    ];
    $questions = [
        ['prompt' => 'Tell us about your PHP experience.', 'required' => true],
        ['prompt' => 'What would you like to learn?', 'required' => false],
    ];
    $letter = ['coverLetter' => 'My experience building platform services would translate well to this engineering role.'];

    Sanctum::actingAs($employer);
    $listingId = $this->postJson($listings, $input + ['screeningQuestions' => $questions])->assertCreated()
        ->assertJsonPath('data.screeningQuestions', $questions)->json('data.id');
    $owned = "{$listings}/{$listingId}";
    $this->postJson("{$owned}/publish")->assertOk();
    $this->putJson($owned, $input)->assertOk()->assertJsonPath('data.screeningQuestions', $questions);
    $public = "/api/v1/job-listings/{$listingId}";
    $version = $this->getJson($public)->assertOk()->assertJsonPath('data.screeningQuestions', $questions)->json('data.screeningVersion');

    Sanctum::actingAs($candidate);
    $this->postJson("{$public}/application-draft", $letter + ['screeningVersion' => $version, 'screeningAnswers' => [null, 'Team mentoring']])
        ->assertOk()->assertJsonPath('data.screeningAnswers', [null, 'Team mentoring']);
    $this->postJson("{$public}/applications", $letter + ['screeningVersion' => $version, 'screeningAnswers' => [null]])
        ->assertUnprocessable()->assertJsonPath('message', 'Answer all required screening questions before submitting.');

    Sanctum::actingAs($employer);
    $questions[0]['prompt'] = 'Which Laravel projects have you built?';
    $updatedVersion = $this->putJson($owned, $input + ['screeningQuestions' => $questions])->assertOk()->json('data.screeningVersion');
    expect($updatedVersion)->not->toBe($version);

    Sanctum::actingAs($candidate);
    $this->postJson("{$public}/applications", $letter + ['screeningVersion' => $version, 'screeningAnswers' => ['Old answer']])
        ->assertUnprocessable()->assertJsonPath('message', 'The screening questions have changed. Refresh the job and review the current questions.');
    $snapshot = [$questions[0] + ['answer' => 'A job board API.'], $questions[1] + ['answer' => null]];
    $applicationId = $this->postJson("{$public}/applications", $letter + ['screeningVersion' => $updatedVersion, 'screeningAnswers' => ['A job board API.']])
        ->assertCreated()->assertJsonPath('data.screeningResponses', $snapshot)->json('data.id');

    Sanctum::actingAs($employer);
    $this->putJson($owned, $input + ['screeningQuestions' => []])->assertOk()->assertJsonMissingPath('data.screeningQuestions');
    $this->getJson("/api/v1/job-applications/{$applicationId}")->assertOk()->assertJson(['data' => ['application' => ['screeningResponses' => $snapshot]]], true)->assertJsonCount(count($snapshot), 'data.application.screeningResponses');
});
