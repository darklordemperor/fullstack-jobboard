<?php

use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\RecruitingTeamInvitation;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

test('a recruiter must accept an invitation and receives only the current workspace permissions', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    $recruiter = User::factory()->create(['role' => 'employer']);
    $outsider = User::factory()->create(['role' => 'employer']);
    $listing = JobListing::factory()->for($owner, 'employer')->published()->create();
    $personal = JobListing::factory()->for($recruiter, 'employer')->create();
    $application = JobApplication::factory()->for($listing, 'jobListing')->status(JobApplicationStatus::Submitted)->create();
    $team = '/api/v1/employer/team';
    $listings = '/api/v1/employer/job-listings';
    $workspace = ['X-Recruiting-Workspace' => (string) $owner->id];
    $listingOnly = ['manageListings' => true, 'manageApplications' => false];
    $applicationsOnly = ['manageListings' => false, 'manageApplications' => true];
    $draft = [
        'title' => 'Recruiter-created draft',
        'description' => 'Join our engineering team to deliver reliable public services for job seekers.',
        'location' => 'Bangkok',
        'employmentType' => 'full_time',
        'category' => 'Engineering',
        'salaryMinimum' => 35000,
        'salaryMaximum' => 65000,
    ];
    $changeStatus = "/api/v1/employer/applications/{$application->id}/status";
    $assignment = "/api/v1/employer/applications/{$application->id}/assignment";

    Sanctum::actingAs($owner);
    $this->postJson("{$team}/invitations", ['email' => $recruiter->email] + $listingOnly)->assertCreated();
    $membership = $this->getJson($team)->assertOk()->assertJsonPath('data.members.0.status', 'pending')->json('data.members.0.id');
    $accept = "{$team}/invitations/{$membership}/accept";

    Sanctum::actingAs($outsider);
    $this->getJson($team)->assertOk()->assertJsonCount(0, 'data.invitations');
    $this->postJson($accept)->assertUnprocessable();
    $this->getJson("{$listings}/{$listing->id}", $workspace)->assertForbidden();

    Sanctum::actingAs($recruiter);
    $this->getJson($team)->assertOk()->assertJsonPath('data.invitations.0.id', $membership);
    $this->getJson("{$listings}/{$listing->id}", $workspace)->assertForbidden();
    $this->postJson($accept)->assertOk();
    $this->getJson("{$listings}/{$personal->id}")->assertOk();
    $this->getJson("{$listings}/{$listing->id}", $workspace)->assertOk();
    $this->getJson("{$listings}/{$personal->id}", $workspace)->assertForbidden();
    $draftId = $this->postJson($listings, $draft, $workspace)->assertCreated()->json('data.id');
    $this->assertDatabaseHas('job_listings', ['id' => $draftId, 'employer_id' => $owner->id]);
    $this->getJson("{$listings}/{$listing->id}/applications", $workspace)->assertForbidden();
    $this->getJson("/api/v1/job-applications/{$application->id}/resume?workspace={$owner->id}")->assertForbidden();
    $this->patchJson($changeStatus, ['status' => 'reviewing'], $workspace)->assertForbidden();
    $this->putJson($assignment, ['recruiterId' => $recruiter->id], $workspace)->assertForbidden();
    $owner->forceFill(['email_verified_at' => null])->save();
    $this->postJson("{$listings}/{$draftId}/publish", [], $workspace)->assertForbidden();
    $owner->markEmailAsVerified();
    $this->postJson("{$listings}/{$draftId}/publish", [], $workspace)->assertOk();

    Sanctum::actingAs($owner);
    $this->putJson($assignment, ['recruiterId' => $recruiter->id])->assertUnprocessable();
    $this->patchJson("{$team}/members/{$membership}", $applicationsOnly)->assertOk();
    $this->putJson($assignment, ['recruiterId' => $outsider->id])->assertUnprocessable();
    $this->putJson($assignment, ['recruiterId' => $recruiter->id])->assertOk();

    Sanctum::actingAs($recruiter);
    $this->putJson("{$listings}/{$draftId}", $draft, $workspace)->assertForbidden();
    $this->getJson("{$listings}/{$listing->id}/applications", $workspace)->assertOk();
    $this->getJson("{$listings}/{$listing->id}/applications?assignedToMe=1", $workspace)
        ->assertOk()->assertJsonPath('data.items.0.assignedRecruiterId', $recruiter->id);
    $this->patchJson($changeStatus, ['status' => 'reviewing'], $workspace)->assertOk();

    Sanctum::actingAs($owner);
    $this->getJson("{$listings}/{$listing->id}/applications?assignedToMe=1")->assertOk()->assertJsonCount(0, 'data.items');
    $this->getJson($team)->assertOk()->assertJsonFragment([
        'actorName' => $recruiter->name,
        'action' => 'applications.updateStatus',
        'subjectId' => $application->id,
    ])->assertJsonFragment([
        'actorName' => $owner->name,
        'action' => 'applications.assignRecruiter',
        'subjectId' => $application->id,
    ])->assertJsonFragment([
        'actorName' => $recruiter->name,
        'action' => 'listings.store',
        'subjectId' => $draftId,
    ]);
    $this->deleteJson("{$team}/members/{$membership}")->assertOk();

    Sanctum::actingAs($recruiter);
    $this->getJson($team)->assertOk()->assertJsonCount(0, 'data.workspaces');
    $this->getJson("{$listings}/{$listing->id}", $workspace)->assertForbidden();
    $this->getJson("{$listings}/{$personal->id}")->assertOk();
});

test('email links expire, rotate on an owner resend, require the verified recipient and are consumed or revoked', function () {
    Notification::fake();
    $owner = User::factory()->create(['role' => 'employer']);
    $recipient = User::factory()->unverified()->create(['role' => 'employer', 'locale' => 'th']);
    $other = User::factory()->create(['role' => 'employer']);
    $team = '/api/v1/employer/team';
    $accept = "{$team}/invitations/accept";

    Sanctum::actingAs($owner);
    $invite = ['email' => $recipient->email, 'manageListings' => false, 'manageApplications' => true];
    $this->postJson("{$team}/invitations", $invite)->assertCreated();
    $data = $this->getJson($team)->assertOk()->json('data.members.0');
    $id = $data['id'];
    $resend = "{$team}/invitations/{$id}/resend";
    expect($data)->not->toHaveKey('token')->not->toHaveKey('invitation_token_hash');
    expect($data['invitationExpired'])->toBeFalse();

    $notifiable = Notification::route('mail', $recipient->email);
    $first = Notification::sent($notifiable, RecruitingTeamInvitation::class)->sole();
    expect($first->locale)->toBe('th');
    expect($first->toMail($notifiable)->actionUrl)->toEndWith('/team-invitation#token='.$first->token);
    expect($first->shouldSend($notifiable, 'mail'))->toBeTrue();
    $this->assertDatabaseHas('recruiting_team_members', ['id' => $id, 'invitation_token_hash' => hash('sha256', $first->token)]);

    Sanctum::actingAs($other);
    $this->postJson($resend)->assertUnprocessable();
    $this->postJson($accept, ['token' => $first->token])->assertUnprocessable();

    Sanctum::actingAs($recipient);
    $this->postJson($accept, ['token' => $first->token])->assertForbidden();
    $recipient->markEmailAsVerified();
    $this->travel(8)->days();
    $this->getJson($team)->assertOk()->assertJsonCount(0, 'data.invitations');
    $this->postJson($accept, ['token' => $first->token])->assertUnprocessable();
    $this->postJson("{$team}/invitations/{$id}/accept")->assertUnprocessable();

    Sanctum::actingAs($owner);
    $this->getJson($team)->assertOk()->assertJsonPath('data.members.0.invitationExpired', true);
    $this->postJson($resend)->assertOk();
    $second = Notification::sent($notifiable, RecruitingTeamInvitation::class)->last();
    expect($second->token)->not->toBe($first->token);
    expect($first->shouldSend($notifiable, 'mail'))->toBeFalse();
    $this->getJson($team)->assertOk()->assertJsonPath('data.activity.0.action', 'team.invitationResent');
    $this->deleteJson("{$team}/members/{$id}")->assertOk();
    $this->postJson($resend)->assertUnprocessable();

    Sanctum::actingAs($recipient);
    $this->postJson($accept, ['token' => $second->token])->assertUnprocessable();
    Sanctum::actingAs($owner);
    $this->postJson("{$team}/invitations", $invite)->assertCreated();
    $third = Notification::sent($notifiable, RecruitingTeamInvitation::class)->last();
    expect($third->token)->not->toBe($second->token);
    Notification::assertSentOnDemand(RecruitingTeamInvitation::class, fn (
        RecruitingTeamInvitation $notification,
        array $channels,
        AnonymousNotifiable $target,
    ): bool => $channels === ['mail'] && $target->routeNotificationFor('mail') === $recipient->email);

    Sanctum::actingAs($recipient);
    $this->postJson($accept, ['token' => $third->token])->assertOk();
    $this->postJson($accept, ['token' => $third->token])->assertUnprocessable();
    $this->getJson($team)->assertOk()
        ->assertJsonPath('data.workspaces.0.ownerId', $owner->id)
        ->assertJsonPath('data.workspaces.0.manageListings', false)
        ->assertJsonPath('data.workspaces.0.manageApplications', true)
        ->assertJsonCount(0, 'data.invitations');
    $this->assertDatabaseHas('recruiting_team_members', ['id' => $id, 'status' => 'active', 'invitation_token_hash' => null]);
});
