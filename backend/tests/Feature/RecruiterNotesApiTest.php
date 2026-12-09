<?php

use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('notes are private to the owner and team members with current application permissions', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    $recruiter = User::factory()->create(['role' => 'employer']);
    $other = User::factory()->create(['role' => 'employer']);
    $listing = JobListing::factory()->for($owner, 'employer')->published()->create();
    $application = JobApplication::factory()->for($listing, 'jobListing')->create();
    $notes = "/api/v1/employer/applications/{$application->id}/notes";
    $team = '/api/v1/employer/team';
    $scope = ['X-Recruiting-Workspace' => (string) $owner->id];
    $body = 'Discuss the candidate’s platform experience in the next hiring meeting.';

    $this->getJson($notes)->assertUnauthorized();
    Sanctum::actingAs($owner);
    $this->postJson($notes, ['body' => '   '])->assertJsonValidationErrors('body');
    $this->postJson("{$team}/invitations", ['email' => $recruiter->email, 'manageListings' => true, 'manageApplications' => false])->assertCreated();
    $membership = $this->getJson($team)->assertOk()->json('data.members.0.id');

    Sanctum::actingAs($recruiter);
    $this->postJson("{$team}/invitations/{$membership}/accept")->assertOk();
    $this->getJson($notes, $scope)->assertForbidden();
    $this->postJson($notes, ['body' => $body], $scope)->assertForbidden();

    Sanctum::actingAs($owner);
    $this->patchJson("{$team}/members/{$membership}", ['manageListings' => false, 'manageApplications' => true])->assertOk();

    Sanctum::actingAs($recruiter);
    $this->postJson($notes, ['body' => $body, 'authorName' => 'Forged author'], $scope)->assertCreated()
        ->assertJsonPath('data.authorName', $recruiter->name)->assertJsonPath('data.body', $body);

    Sanctum::actingAs($other);
    $this->getJson($notes)->assertForbidden();
    $this->getJson($notes, $scope)->assertForbidden();
    Sanctum::actingAs($application->applicant);
    $this->getJson($notes)->assertForbidden();
    $this->postJson($notes, ['body' => 'Candidate note'])->assertForbidden();
    $this->getJson("/api/v1/job-applications/{$application->id}")->assertOk()->assertDontSee($body);

    Sanctum::actingAs($owner);
    $this->getJson($notes)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data.items.0.authorName', $recruiter->name)->assertJsonPath('data.items.0.body', $body)
        ->assertJsonPath('data.pagination.total', 1);
    $this->getJson($team)->assertOk()->assertJsonFragment(['action' => 'applications.storeRecruiterNote', 'actorName' => $recruiter->name])
        ->assertDontSee($body);
    $this->deleteJson("{$team}/members/{$membership}")->assertOk();
    Sanctum::actingAs($recruiter);
    $this->getJson($notes, $scope)->assertForbidden();
});
