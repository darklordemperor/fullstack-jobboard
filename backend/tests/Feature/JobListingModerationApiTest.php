<?php

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

test('only candidates can submit one private report for an available listing', function () {
    $listing = JobListing::factory()->published()->create();
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $path = "/api/v1/job-listings/{$listing->id}/reports";
    $adminPath = '/api/v1/admin/job-listing-reports';
    $payload = ['category' => 'misleading', 'details' => 'The salary in the title contradicts the description.'];

    $this->postJson($path, $payload)->assertUnauthorized();
    $this->getJson($adminPath)->assertUnauthorized();
    Sanctum::actingAs($listing->employer);
    $this->postJson($path, $payload)->assertForbidden();
    $this->getJson($adminPath)->assertForbidden();

    Sanctum::actingAs($candidate);
    $this->postJson($path, ['category' => 'invalid', 'details' => ' '])->assertJsonValidationErrors(['category', 'details']);
    $id = $this->postJson($path, $payload)->assertCreated()->assertJsonMissingPath('data.details')->json('data.id');
    $this->postJson($path, $payload)->assertConflict();
    $this->getJson("{$adminPath}/{$id}")->assertForbidden();
    $this->postJson("{$adminPath}/{$id}/decisions", ['action' => 'hide', 'reason' => 'Test'])->assertForbidden();
    $this->getJson("/api/v1/job-listings/{$listing->id}")->assertOk()->assertJsonMissingPath('data.moderationHidden');
    $closed = JobListing::factory()->closed()->create();
    $this->postJson("/api/v1/job-listings/{$closed->id}/reports", $payload)->assertNotFound();
    $this->assertDatabaseCount('job_listing_reports', 1);
});

test('a moderator can hide and restore a listing with evidence, independent lifecycle and append-only history', function () {
    Notification::fake();
    $listing = JobListing::factory()->published()->create(['description' => 'Original listing text.']);
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $admin = User::factory()->create(['role' => 'admin', 'name' => 'Listing Moderator']);
    $public = "/api/v1/job-listings/{$listing->id}";
    $saved = "/api/v1/jobseeker/saved-jobs/{$listing->id}";
    $path = '/api/v1/admin/job-listing-reports';

    Sanctum::actingAs($candidate);
    $this->postJson($saved)->assertOk();
    $reportId = $this->postJson("{$public}/reports", ['category' => 'suspected_scam', 'details' => 'An advance fee is required.'])
        ->assertCreated()->json('data.id');
    $listing->update(['description' => 'Edited listing text.']);

    Sanctum::actingAs($admin);
    $this->getJson($path)->assertOk()->assertJsonPath('data.items.0.id', $reportId)
        ->assertJsonMissingPath('data.items.0.details');
    $this->getJson("{$path}/{$reportId}")->assertOk()
        ->assertJsonPath('data.report.reportedDescription', 'Original listing text.')
        ->assertJsonPath('data.report.currentDescription', 'Edited listing text.')
        ->assertJsonPath('data.report.details', 'An advance fee is required.');
    $decisions = "{$path}/{$reportId}/decisions";
    $this->postJson($decisions, ['action' => 'hide', 'reason' => ' '])->assertJsonValidationErrors('reason');
    $this->postJson($decisions, ['action' => 'hide', 'reason' => 'Confirmed a request for payment.'])->assertOk();
    $this->postJson($decisions, ['action' => 'hide', 'reason' => 'Repeated request.'])->assertConflict();
    $this->getJson("/api/v1/admin/audit-entries?action=listing_reviewed&actorId={$admin->id}")
        ->assertOk()->assertJsonPath('data.pagination.total', 1)->assertJsonPath('data.items.0.newValue', 'hide');
    $this->getJson($path)->assertOk()->assertJsonPath('data.pagination.total', 0);
    $this->getJson("{$path}?status=reviewed")->assertOk()->assertJsonPath('data.items.0.moderationHidden', true);
    $this->getJson("{$path}/{$reportId}")->assertOk()->assertJsonPath('data.canRestore', true)
        ->assertJsonPath('data.history.items.0.reason', 'Confirmed a request for payment.')
        ->assertJsonPath('data.history.items.0.adminName', 'Listing Moderator');

    Sanctum::actingAs($candidate);
    $this->getJson($public)->assertNotFound();
    $this->getJson('/api/v1/job-listings')->assertOk()->assertJsonPath('data.items', []);
    $this->getJson('/api/v1/jobseeker/saved-jobs')->assertOk()->assertJsonPath('data.jobListingIds', []);
    $this->postJson($saved)->assertNotFound();
    $this->postJson("{$public}/applications", ['coverLetter' => str_repeat('Relevant experience. ', 5)])->assertNotFound();
    $this->assertDatabaseHas('saved_job_listings', ['job_listing_id' => $listing->id, 'user_id' => $candidate->id]);

    Sanctum::actingAs($listing->employer);
    $this->getJson("/api/v1/employer/job-listings/{$listing->id}")->assertOk()->assertJsonPath('data.moderationHidden', true);
    $this->postJson("/api/v1/employer/job-listings/{$listing->id}/publish")->assertOk()->assertJsonPath('data.moderationHidden', true);

    Sanctum::actingAs($admin);
    $this->postJson($decisions, ['action' => 'restore', 'reason' => 'Listing was corrected.'])->assertOk();
    $this->postJson($decisions, ['action' => 'restore', 'reason' => 'Repeated request.'])->assertConflict();
    $this->getJson("{$path}/{$reportId}")->assertOk()->assertJsonPath('data.canRestore', false)
        ->assertJsonPath('data.history.items.0.action', 'restore')
        ->assertJsonPath('data.history.items.1.action', 'hide');
    $this->getJson($public)->assertOk();
    $this->assertDatabaseCount('job_listing_review_actions', 2);

    $anotherCandidate = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($anotherCandidate);
    $newReport = $this->postJson("{$public}/reports", ['category' => 'other', 'details' => 'New information about the employer.'])
        ->assertCreated()->json('data.id');
    Sanctum::actingAs($admin);
    $this->postJson("{$path}/{$newReport}/decisions", ['action' => 'hide', 'reason' => 'Investigating new information.'])->assertOk();
    $this->postJson($decisions, ['action' => 'restore', 'reason' => 'Stale restore.'])->assertConflict();

    Sanctum::actingAs($listing->employer);
    $this->postJson("/api/v1/employer/job-listings/{$listing->id}/close")->assertOk();
    Sanctum::actingAs($admin);
    $this->postJson("{$path}/{$newReport}/decisions", ['action' => 'restore', 'reason' => 'Investigation completed.'])->assertOk();
    $this->getJson($public)->assertNotFound();
    expect($listing->refresh()->status->value)->toBe('closed');
});

test('dismissal records the reason without changing listing visibility', function () {
    $listing = JobListing::factory()->published()->create();
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $public = "/api/v1/job-listings/{$listing->id}";
    $id = $this->postJson("{$public}/reports", ['category' => 'other', 'details' => 'I saw this twice.'])
        ->assertCreated()->json('data.id');

    Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    $path = "/api/v1/admin/job-listing-reports/{$id}";
    $this->postJson("{$path}/decisions", ['action' => 'dismiss', 'reason' => 'Insufficient evidence.'])->assertOk();
    $this->getJson($path)->assertOk()->assertJsonPath('data.history.items.0.action', 'dismiss')
        ->assertJsonPath('data.history.items.0.reason', 'Insufficient evidence.');
    $this->getJson($public)->assertOk();
    expect(DB::table('job_listings')->where('id', $listing->id)->value('moderation_hidden_at'))->toBeNull();
});

test('the owner submits a hidden listing for review and only approval of the current revision restores it', function () {
    $listing = JobListing::factory()->published()->create();
    $public = "/api/v1/job-listings/{$listing->id}";
    $owned = "/api/v1/employer/job-listings/{$listing->id}";
    $reports = '/api/v1/admin/job-listing-reports';
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $moderator = User::factory()->create(['role' => 'admin']);
    $replacement = [
        'title' => 'Revised platform engineer',
        'description' => 'Maintain our backend services and improve reliability across the platform.',
        'location' => 'Bangkok',
        'employmentType' => 'full_time',
        'category' => 'Engineering',
        'salaryMinimum' => 40000,
        'salaryMaximum' => 60000,
        'submitForReview' => true,
    ];

    Sanctum::actingAs($listing->employer);
    $this->putJson($owned, $replacement)->assertUnprocessable();
    expect($listing->refresh()->title)->not->toBe($replacement['title']);

    Sanctum::actingAs($candidate);
    $reportId = $this->postJson("{$public}/reports", ['category' => 'misleading', 'details' => 'Private report details.'])
        ->assertCreated()->json('data.id');
    $decisions = "{$reports}/{$reportId}/decisions";

    Sanctum::actingAs($moderator);
    $this->postJson($decisions, [
        'action' => 'hide',
        'reason' => 'Internal moderator evidence.',
        'employerFeedback' => 'Clarify the salary range.',
    ])->assertOk();

    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($owned)->assertForbidden();
    $this->putJson($owned, $replacement)->assertForbidden();

    Sanctum::actingAs($listing->employer);
    $this->getJson($owned)->assertOk()
        ->assertJsonPath('data.moderation.status', 'hidden')
        ->assertJsonPath('data.moderation.feedback', 'Clarify the salary range.')
        ->assertDontSee('Internal moderator evidence.')
        ->assertDontSee('Private report details.');
    $this->putJson($owned, $replacement)->assertOk()
        ->assertJsonPath('data.moderation.status', 'pending')
        ->assertJsonMissingPath('data.moderation.snapshot');
    $this->putJson($owned, $replacement)->assertUnprocessable();
    $this->putJson($owned, array_replace($replacement, ['title' => 'Concurrent edit', 'submitForReview' => false]))->assertUnprocessable();
    $this->getJson($public)->assertNotFound();
    $this->assertDatabaseCount('job_listing_revisions', 1);

    Sanctum::actingAs($moderator);
    $this->getJson("{$reports}?status=revision_pending")->assertOk()->assertJsonPath('data.items.0.id', $reportId);
    $first = $this->getJson("{$reports}/{$reportId}")->assertOk()->assertJsonPath('data.canRestore', false)
        ->assertJsonPath('data.revision.snapshot.title', $replacement['title'])->json('data.revision.id');
    $this->postJson($decisions, ['action' => 'restore', 'reason' => 'This tab predates the revision.'])->assertConflict();
    $this->postJson($decisions, ['action' => 'request_changes', 'reason' => 'Needs more detail.', 'revisionId' => $first])
        ->assertJsonValidationErrors('employerFeedback');
    $this->postJson($decisions, [
        'action' => 'request_changes',
        'reason' => 'Internal notes on the role.',
        'employerFeedback' => 'Specify whether this position is hybrid.',
        'revisionId' => $first,
    ])->assertOk();
    $this->getJson("{$reports}?status=revision_pending")->assertOk()->assertJsonPath('data.items', []);
    $this->getJson($public)->assertNotFound();

    Sanctum::actingAs($listing->employer);
    $this->getJson($owned)->assertOk()->assertJsonPath('data.moderation.status', 'changes_requested')
        ->assertJsonPath('data.moderation.feedback', 'Specify whether this position is hybrid.')
        ->assertDontSee('Internal notes on the role.');
    $this->putJson($owned, array_replace($replacement, ['location' => 'Bangkok / hybrid']))->assertOk();

    Sanctum::actingAs($moderator);
    $latest = $this->getJson("{$reports}/{$reportId}")->assertOk()
        ->assertJsonPath('data.revision.snapshot.location', 'Bangkok / hybrid')->json('data.revision.id');
    $this->postJson($decisions, ['action' => 'restore', 'reason' => 'Stale approval.', 'revisionId' => $first])->assertConflict();
    $this->postJson($decisions, ['action' => 'restore', 'reason' => 'All changes reviewed.', 'revisionId' => $latest])->assertOk();
    $this->postJson($decisions, ['action' => 'restore', 'reason' => 'Repeated approval.', 'revisionId' => $latest])->assertConflict();
    $this->getJson($public)->assertOk()->assertJsonPath('data.location', 'Bangkok / hybrid')->assertJsonMissingPath('data.moderation');

    Sanctum::actingAs($listing->employer);
    $this->getJson($owned)->assertOk()->assertJsonPath('data.moderation.status', 'approved')->assertJsonPath('data.moderationHidden', false);
    $this->assertDatabaseCount('job_listing_revisions', 2);
    $this->assertDatabaseCount('job_listing_review_actions', 3);
});
