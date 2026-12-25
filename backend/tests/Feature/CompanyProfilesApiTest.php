<?php

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

test('a verified employer manages a profile and visitors see only that company’s open listings', function () {
    Storage::fake('local');
    $owner = User::factory()->create(['role' => 'employer']);
    $other = User::factory()->create(['role' => 'employer']);
    $job = JobListing::factory()->for($owner, 'employer')->published()->create();
    JobListing::factory()->for($owner, 'employer')->create();
    JobListing::factory()->for($owner, 'employer')->published()->create(['application_deadline' => '2020-01-01']);
    $hidden = JobListing::factory()->for($owner, 'employer')->published()->create();
    $hidden->forceFill(['moderation_hidden_at' => now()])->save();
    $otherJob = JobListing::factory()->for($other, 'employer')->published()->create();
    $own = '/api/v1/employer/company-profile';
    $public = "/api/v1/companies/{$owner->id}";
    $profile = [
        'name' => 'Example Company',
        'description' => 'We hire software engineers in Bangkok.',
        'website' => 'https://company.example.com',
    ];

    $this->getJson($public)->assertNotFound();
    $this->getJson($own)->assertUnauthorized();
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->postJson($own, $profile)->assertForbidden();
    Sanctum::actingAs(User::factory()->unverified()->create(['role' => 'employer']));
    $this->postJson($own, $profile)->assertForbidden();
    Sanctum::actingAs($owner);
    $this->getJson($own)->assertOk()->assertJsonPath('data', null);
    $this->postJson($own, array_replace($profile, ['website' => 'ftp://company.example.com']))
        ->assertJsonValidationErrors('website');

    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAKklEQVR42mNk87NmIAUwMZAIaK+BBZmzcOlUrIrio7MHsx+GgwbGYZCWAPeqBD/hbhUKAAAAAElFTkSuQmCC');
    $this->post($own, $profile + ['logo' => UploadedFile::fake()->createWithContent('brand.png', $png)], ['Accept' => 'application/json'])
        ->assertOk()->assertJsonPath('data.logoUrl', "{$public}/logo");
    $file = Storage::disk('local')->allFiles('company-logos')[0];
    config(['sanctum.stateful' => ['localhost:3000']]);
    $this->get("{$public}/logo", ['Referer' => 'http://localhost:3000/jobs'])
        ->assertOk()->assertHeader('Content-Type', 'image/webp')->assertHeaderMissing('Set-Cookie')
        ->assertContent(Storage::disk('local')->get($file));
    $this->getJson($public)->assertOk()->assertJsonPath('data.profile.name', $profile['name'])
        ->assertJsonPath('data.pagination.total', 1)
        ->assertJsonPath('data.jobs.0.id', $job->id)
        ->assertJsonPath('data.jobs.0.companyLogoUrl', "{$public}/logo")
        ->assertJsonMissingPath('data.profile.email');
    $items = collect($this->getJson('/api/v1/job-listings')->assertOk()->json('data.items'))->keyBy('id');
    expect($items->get($job->id))->toHaveKey('companyLogoUrl', "{$public}/logo");
    expect($items->get($otherJob->id))->not->toHaveKey('companyLogoUrl');
    $this->getJson("/api/v1/job-listings/{$job->id}")->assertOk()
        ->assertJsonPath('data.company', ['id' => $owner->id, 'name' => $profile['name']]);

    Sanctum::actingAs($other);
    $this->postJson($own, ['employerId' => $owner->id] + array_replace($profile, ['name' => 'Another Company']))
        ->assertOk()->assertJsonPath('data.id', $other->id);
    $this->getJson($public)->assertOk()->assertJsonPath('data.profile.name', $profile['name']);

    Sanctum::actingAs($owner);
    $this->postJson($own, $profile)->assertOk()->assertJsonPath('data.logoUrl', "{$public}/logo");
    $this->postJson($own, $profile + ['removeLogo' => true])->assertOk()->assertJsonPath('data.logoUrl', null);
    $items = collect($this->getJson('/api/v1/job-listings')->assertOk()->json('data.items'))->keyBy('id');
    expect($items->get($job->id))->not->toHaveKey('companyLogoUrl');
    Storage::disk('local')->assertMissing($file);
    $this->get("{$public}/logo")->assertNotFound();
    $owner->forceFill(['suspended_at' => now()])->save();
    Sanctum::actingAs($other);
    $this->getJson($public)->assertNotFound();
});
