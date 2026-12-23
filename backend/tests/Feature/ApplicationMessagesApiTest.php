<?php

use App\Models\JobApplication;
use App\Models\User;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

test('application participants can send retry-safe messages and track which incoming messages they read', function () {
    $application = JobApplication::factory()->create();
    $candidate = $application->applicant;
    $owner = $application->jobListing->employer;
    $route = "/api/v1/job-applications/{$application->id}/messages";
    $payload = ['body' => 'When are you available?', 'clientKey' => (string) Str::uuid()];

    $this->getJson($route)->assertUnauthorized();
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson($route)->assertForbidden();
    $this->postJson($route, $payload)->assertForbidden();
    Sanctum::actingAs($owner);
    $first = $this->postJson($route, $payload)->assertCreated()->assertJsonPath('data.authorRole', 'employer')->json('data.id');
    $this->postJson($route, $payload)->assertCreated()->assertJsonPath('data.id', $first);
    $this->assertDatabaseCount('application_messages', 1);
    $this->assertDatabaseCount('notifications', 1);
    $this->getJson($route)->assertOk()->assertJsonPath('data.unreadCount', 0);
    Sanctum::actingAs($candidate);
    $this->getJson('/api/v1/job-applications/inbox?unread=1')->assertOk()
        ->assertJsonPath('data.items.0.applicationId', $application->id)->assertJsonPath('data.items.0.unreadCount', 1);
    $this->getJson($route)->assertOk()->assertJsonPath('data.unreadCount', 1)->assertJsonPath('data.items.0.unread', true);
    $this->patchJson("{$route}/read", ['throughId' => $first + 100])->assertUnprocessable();
    $this->patchJson("{$route}/read", ['throughId' => $first])->assertOk();
    $this->getJson('/api/v1/job-applications/inbox?unread=1')->assertOk()->assertJsonCount(0, 'data.items');
    $this->getJson($route)->assertOk()->assertJsonPath('data.unreadCount', 0);
    $this->postJson($route, ['body' => 'Tomorrow morning works.', 'clientKey' => (string) Str::uuid()])->assertCreated();
    Sanctum::actingAs($owner);
    $this->getJson($route)->assertOk()->assertJsonPath('data.unreadCount', 1)
        ->assertJsonPath('data.items.0.body', 'Tomorrow morning works.');
});
