<?php

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

test('a library PDF stays private and applications and drafts retain independent copies', function () {
    Notification::fake();
    $disk = Storage::fake('local');
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $listing = JobListing::factory()->published()->create();
    $second = JobListing::factory()->for($listing->employer, 'employer')->published()->create();
    $path = '/api/v1/jobseeker/resumes';
    $pdf = "%PDF-1.4\n1 0 obj\n<</Type /Catalog>>\nendobj\n%%EOF\n";
    $letter = str_repeat('My experience is a good fit for this role. ', 2);
    $submit = "/api/v1/job-listings/{$listing->id}/applications";
    $draft = "/api/v1/job-listings/{$second->id}/application-draft";

    $this->getJson($path)->assertUnauthorized();
    Sanctum::actingAs($candidate);
    $this->post($path, ['resume' => UploadedFile::fake()->create('resume.txt', 9, 'text/plain')], ['Accept' => 'application/json'])
        ->assertJsonValidationErrors('resume');
    $resumeId = $this->post($path, ['resume' => UploadedFile::fake()->createWithContent('engineering.pdf', $pdf)], ['Accept' => 'application/json'])
        ->assertCreated()->assertJsonPath('data.originalName', 'engineering.pdf')->assertJsonMissingPath('data.path')->json('data.id');
    $sourcePath = $disk->allFiles()[0];
    $this->getJson($path)->assertOk()->assertJsonPath('data.items.0.id', $resumeId);
    $this->get("{$path}/{$resumeId}/download")->assertOk()->assertContent($pdf);

    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson($path)->assertOk()->assertJsonPath('data.items', []);
    $this->getJson("{$path}/{$resumeId}/download")->assertNotFound();
    $this->deleteJson("{$path}/{$resumeId}")->assertNotFound();
    $this->postJson($submit, ['coverLetter' => $letter, 'savedResumeId' => $resumeId])->assertJsonValidationErrors('savedResumeId');

    Sanctum::actingAs($listing->employer);
    $this->getJson($path)->assertForbidden();
    $this->getJson("{$path}/{$resumeId}/download")->assertForbidden();

    Sanctum::actingAs($candidate);
    $this->postJson($submit, [
        'coverLetter' => $letter,
        'savedResumeId' => $resumeId,
        'draftResumeRevision' => str_repeat('a', 32),
    ])->assertJsonValidationErrors('savedResumeId');
    $applicationId = $this->postJson($submit, ['coverLetter' => $letter, 'savedResumeId' => $resumeId])
        ->assertCreated()->assertJsonPath('data.resume.originalName', 'engineering.pdf')->json('data.id');
    $revision = $this->postJson($draft, ['coverLetter' => $letter, 'savedResumeId' => $resumeId])
        ->assertOk()->assertJsonPath('data.resume.originalName', 'engineering.pdf')->json('data.revision');
    expect($disk->allFiles())->toHaveCount(3);

    $this->deleteJson("{$path}/{$resumeId}")->assertOk();
    $disk->assertMissing($sourcePath);
    $this->getJson($path)->assertOk()->assertJsonPath('data.items', []);
    $secondApplicationId = $this->postJson("/api/v1/job-listings/{$second->id}/applications", [
        'coverLetter' => $letter,
        'draftResumeRevision' => $revision,
    ])->assertCreated()->json('data.id');
    expect($disk->allFiles())->toHaveCount(2);

    Sanctum::actingAs($listing->employer);
    foreach ([$applicationId, $secondApplicationId] as $id) {
        $this->get("/api/v1/job-applications/{$id}/resume")->assertOk()->assertContent($pdf);
    }
});
