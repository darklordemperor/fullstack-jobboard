<?php

use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('account settings reject competing versions and export typed values', function () {
    $u = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($u);
    $path = '/api/v1/jobseeker/planning-preferences';
    $payload = ['version' => 0, 'weights' => [0, 1, 2, 3]];
    $this->getJson($path)->assertJsonPath('data.version', 0);
    $this->putJson($path, $payload)->assertOk();
    $this->putJson($path, $payload)->assertConflict();
    $this->putJson($path, ['version' => 1, 'calendar' => ['monthly' => true, 'kinds' => []]])->assertJsonPath('data.version', 2);
    $this->putJson($path, ['version' => 1, 'weights' => [1, 1, 1, 1]])->assertConflict();
    $this->putJson($path, ['version' => 2, 'weights' => [6, 1, 1, 1]])->assertUnprocessable();
    $this->getJson($path)->assertJsonPath('data.weights.0', 0)->assertJsonPath('data.calendar.monthly', true);
    $export = $this->getJson('/api/v1/jobseeker/account-export')->streamedContent();
    expect(json_decode($export, true)['preferences']['weights'])->toBe($payload['weights']);
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson($path)->assertJsonPath('data.weights', null);
});
