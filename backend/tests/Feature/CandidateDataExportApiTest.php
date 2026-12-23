<?php

use App\Models\JobApplication;
use App\Models\User;

test('only the authenticated candidate can download their profile and applications', function () {
    $url = '/api/v1/jobseeker/account-export';
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $other = User::factory()->create(['role' => 'jobseeker']);
    $own = JobApplication::factory()->create(['applicant_id' => $candidate->id]);
    JobApplication::factory()->create(['applicant_id' => $other->id]);

    $this->getJson($url)->assertUnauthorized();
    $this->actingAs(User::factory()->create(['role' => 'employer']))->getJson($url)->assertForbidden();
    $response = $this->actingAs($candidate)->get($url.'?user='.$other->id)->assertOk()
        ->assertDownload('jobboard-candidate-data.json');

    $data = json_decode($response->streamedContent(), true, flags: JSON_THROW_ON_ERROR);
    expect($data['profile']['email'])->toBe($candidate->email)
        ->and($data['profile'])->not->toHaveKey('password')
        ->and(array_column($data['applications'], 'id'))->toBe([$own->id])
        ->and($data['applications'][0])->not->toHaveKey('resume_path');
});
