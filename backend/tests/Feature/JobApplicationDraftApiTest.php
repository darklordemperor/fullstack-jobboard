<?php

use App\Models\JobListing;
use App\Models\User;
use App\Notifications\NewJobApplicationNotification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

test('a private draft can retain and replace a resume before explicit submission', function () {
    Notification::fake();
    $disk = Storage::fake('local');
    $job = JobListing::factory()->published()->create();
    $base = "/api/v1/job-listings/{$job->id}";
    $path = "{$base}/application-draft";
    $user = User::factory()->create(['role' => 'jobseeker']);

    $this->getJson($path)->assertUnauthorized();
    Sanctum::actingAs($job->employer);
    $this->getJson($path)->assertForbidden();
    $this->postJson($path, ['coverLetter' => 'Draft'])->assertForbidden();
    $this->deleteJson($path)->assertForbidden();

    Sanctum::actingAs($user);
    $this->getJson($path)->assertOk()->assertJsonPath('data', null);
    $this->post($path, [
        'coverLetter' => 'First paragraph',
        'resume' => UploadedFile::fake()->create('first.pdf', 50, 'application/pdf'),
    ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.resume.originalName', 'first.pdf')
        ->assertJsonMissingPath('data.resume.path');
    $firstFile = $disk->allFiles()[0];
    $firstRevision = $this->getJson($path)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data.coverLetter', 'First paragraph')->json('data.revision');
    $this->assertDatabaseCount('job_applications', 0);
    Notification::assertNothingSent();

    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson($path)->assertOk()->assertJsonPath('data', null);
    $this->deleteJson($path)->assertOk();
    $this->postJson("{$base}/applications", [
        'coverLetter' => str_repeat('An unrelated candidate. ', 4),
        'draftResumeRevision' => $firstRevision,
    ])->assertUnprocessable();
    $disk->assertExists($firstFile);

    Sanctum::actingAs($user);
    $latest = $this->post($path, [
        'coverLetter' => 'Second paragraph',
        'resume' => UploadedFile::fake()->create('revised.pdf', 65, 'application/pdf'),
    ], ['Accept' => 'application/json'])->assertOk()->json('data.revision');
    $disk->assertMissing($firstFile);
    $this->postJson($path, ['coverLetter' => 'Kept PDF'])->assertOk()->assertJsonPath('data.resume.originalName', 'revised.pdf');
    $coverLetter = str_repeat('My experience suits the requirements of this role. ', 2);
    $this->postJson("{$base}/applications", ['coverLetter' => $coverLetter, 'draftResumeRevision' => $latest])->assertUnprocessable();

    $latest = $this->getJson($path)->assertOk()->json('data.revision');
    $applicationId = $this->postJson("{$base}/applications", [
        'coverLetter' => $coverLetter,
        'draftResumeRevision' => $latest,
    ])->assertCreated()
        ->assertJsonPath('data.resume.originalName', 'revised.pdf')
        ->json('data.id');
    $this->getJson($path)->assertOk()->assertJsonPath('data', null);
    $this->assertDatabaseCount('job_application_drafts', 0);
    $this->assertDatabaseCount('job_applications', 1);
    expect($disk->allFiles())->toHaveCount(1);
    Notification::assertSentTo($job->employer, NewJobApplicationNotification::class);

    Sanctum::actingAs($job->employer);
    $this->get("/api/v1/job-applications/{$applicationId}/resume")->assertOk()->assertDownload()
        ->assertHeaderContains('Content-Disposition', "filename*=utf-8''revised.pdf");
});

test('stale draft edits and deletion cannot overwrite a newer autosave', function () {
    $job = JobListing::factory()->published()->create();
    $path = "/api/v1/job-listings/{$job->id}/application-draft";
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));

    $firstRevision = $this->postJson($path, ['coverLetter' => 'First', 'expectedRevision' => 'missing'])
        ->assertOk()->json('data.revision');
    $latestRevision = $this->postJson($path, ['coverLetter' => 'Latest', 'expectedRevision' => $firstRevision])
        ->assertOk()->json('data.revision');
    foreach (['missing', $firstRevision] as $staleRevision) {
        $this->postJson($path, ['coverLetter' => 'Stale', 'expectedRevision' => $staleRevision])
            ->assertConflict()->assertJsonValidationErrors('expectedRevision');
        $this->deleteJson("{$path}?expectedRevision={$staleRevision}")
            ->assertConflict()->assertJsonValidationErrors('expectedRevision');
    }
    $this->getJson($path)->assertOk()->assertJsonPath('data.coverLetter', 'Latest')
        ->assertJsonPath('data.revision', $latestRevision);
    $this->deleteJson("{$path}?expectedRevision={$latestRevision}")->assertOk();
    $this->postJson($path, ['coverLetter' => 'Stale', 'expectedRevision' => $latestRevision])->assertConflict();
    $this->getJson($path)->assertOk()->assertJsonPath('data', null);
});

test('discard and resume removal delete unused draft attachments', function () {
    $disk = Storage::fake('local');
    $job = JobListing::factory()->published()->create();
    $path = "/api/v1/job-listings/{$job->id}/application-draft";
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));

    $saveFile = fn () => $this->post($path, [
        'coverLetter' => '',
        'resume' => UploadedFile::fake()->create('draft.pdf', 15, 'application/pdf'),
    ], ['Accept' => 'application/json'])->assertOk();
    $saveFile();
    $this->postJson($path, ['coverLetter' => 'Still editing.', 'removeResume' => true])
        ->assertOk()->assertJsonPath('data.resume', null);
    expect($disk->allFiles())->toBeEmpty();
    $saveFile();
    $this->deleteJson($path)->assertOk();
    $this->deleteJson($path)->assertOk();
    expect($disk->allFiles())->toBeEmpty();
    $this->assertDatabaseCount('job_application_drafts', 0);
});
