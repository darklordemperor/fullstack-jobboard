<?php

use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Infrastructure\Persistence\Eloquent\CandidateProgress;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\DeadlineNotification;
use App\Notifications\GoalSummary;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

function batchOffer()
{
    Notification::fake();
    $app = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    Sanctum::actingAs($app->jobListing->employer);
    $key = test()->postJson("/api/v1/employer/applications/{$app->id}/offers", ['terms' => 'Full time', 'expiresAt' => now('UTC')->addHours(23)->toISOString()])->assertCreated()->json('data.offer.id');
    Notification::fake();

    return [$app, $key];
}
test('offer reminders are unique per window and delayed notices recheck the deadline', function () {
    [$app,$key] = batchOffer();
    $this->artisan('jobs:deadline-reminders');
    $this->artisan('jobs:deadline-reminders');
    Notification::assertSentToTimes($app->applicant, DeadlineNotification::class, 1);
    $notice = Notification::sent($app->applicant, DeadlineNotification::class)->first();
    expect($notice->shouldSend($app->applicant, 'database'))->toBeTrue();
    $this->travel(22)->hours();
    $this->artisan('jobs:deadline-reminders');
    $this->artisan('jobs:deadline-reminders');
    Notification::assertSentToTimes($app->applicant, DeadlineNotification::class, 2);
    expect($notice->shouldSend($app->applicant, 'database'))->toBeFalse();
    DB::table('job_offers')->where('offer_key', $key)->update(['status' => 'revoked']);
    expect(Notification::sent($app->applicant, DeadlineNotification::class)->last()->shouldSend($app->applicant, 'database'))->toBeFalse();
});
test('only participants can compare and extend an offer, resetting reminders', function () {
    [$app,$key] = batchOffer();
    $url = "/api/v1/offers/$key/extension";
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson('/api/v1/jobseeker/compare-offers')->assertJsonCount(0, 'data.items');
    $this->postJson($url, ['days' => 1])->assertNotFound();
    Sanctum::actingAs($app->applicant);
    $this->getJson('/api/v1/jobseeker/compare-offers')->assertOk()->assertJsonPath('data.items.0.id', $app->id);
    $this->postJson($url, ['days' => 15])->assertUnprocessable();
    $this->postJson($url, ['days' => 2])->assertOk()->assertJsonPath('data.status', 'requested');
    $this->getJson($url)->assertOk()->assertJsonPath('data.status', 'requested');
    $this->postJson($url, ['days' => 1])->assertConflict();
    $this->artisan('jobs:deadline-reminders');
    Sanctum::actingAs($app->jobListing->employer);
    $this->postJson($url, ['decision' => 'approved'])->assertOk();
    $this->postJson($url, ['decision' => 'approved'])->assertConflict();
    $old = Notification::sent($app->applicant, DeadlineNotification::class)->first();
    expect($old->shouldSend($app->applicant, 'database'))->toBeFalse();
    $this->travel(48)->hours();
    $this->artisan('jobs:deadline-reminders');
    Notification::assertSentToTimes($app->applicant, DeadlineNotification::class, 2);
    $this->assertDatabaseHas('job_application_timeline_events', ['type' => 'offer_extension_approved', 'job_application_id' => $app->id]);
});
test('personal weekly goals use four Bangkok weeks and send one opt-in summary', function () {
    [$app] = batchOffer();
    Sanctum::actingAs($app->applicant);
    $this->putJson('/api/v1/jobseeker/goals', ['target' => 4, 'notify' => true])->assertOk()->assertJsonCount(4, 'data.weeks')->assertJsonPath('data.weeks.0.offers', 1);
    $summary = app(CandidateProgress::class);
    $summary->summaries();
    $summary->summaries();
    Notification::assertSentToTimes($app->applicant, GoalSummary::class, 1);
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson('/api/v1/jobseeker/goals')->assertJsonPath('data.target', null);
});
test('talent requires consent, isolates workspaces and removes private notes after withdrawal', function () {
    [$app] = batchOffer();
    $owner = $app->jobListing->employer;
    $url = "/api/v1/jobseeker/applications/{$app->id}/talent";
    $pool = '/api/v1/employer/talent';
    DB::table('job_applications')->where('id', $app->id)->update(['career_profile' => json_encode(['skills' => ['Laravel'], 'experience' => '5 years'])]);
    $this->getJson($pool)->assertOk()->assertJsonCount(0, 'data.items');
    Sanctum::actingAs($app->applicant);
    $this->postJson($url)->assertOk();
    $this->getJson($pool)->assertForbidden();
    Sanctum::actingAs($owner);
    $id = $this->getJson($pool.'?skill=Laravel&experience=years')->assertOk()->assertJsonCount(1, 'data.items')->json('data.items.0.id');
    $this->putJson("$pool/$id", ['notes' => 'follow up', 'tags' => 'php'])->assertOk();
    $job = JobListing::factory()->published()->create(['employer_id' => $owner->id]);
    $this->postJson("$pool/$id/invite", ['listing' => $job->id])->assertOk();
    $this->postJson("$pool/$id/invite", ['listing' => $job->id])->assertConflict();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($pool)->assertJsonCount(0, 'data.items');
    $this->putJson("$pool/$id", ['notes' => 'test', 'tags' => 'php'])->assertNotFound();
    Sanctum::actingAs($app->applicant);
    $this->deleteJson($url)->assertOk();
    $this->assertDatabaseCount('talent_memberships', 0);
    $this->postJson($url)->assertOk();
    $this->travel(91)->days();
    Sanctum::actingAs($owner);
    $this->getJson($pool)->assertJsonCount(0, 'data.items');
});

test('an employer can decline without changing the original offer and expired offers are locked', function () {
    [$app,$key] = batchOffer();
    $until = DB::table('job_offers')->where('offer_key', $key)->value('expires_at');
    $url = "/api/v1/offers/$key/extension";
    Sanctum::actingAs($app->applicant);
    $this->postJson($url, ['days' => 4])->assertOk();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->postJson($url, ['decision' => 'approved'])->assertNotFound();
    Sanctum::actingAs($app->jobListing->employer);
    $this->postJson($url, ['decision' => 'rejected'])->assertOk()->assertJsonPath('data.status', 'rejected');
    $this->assertDatabaseHas('job_offers', ['offer_key' => $key, 'expires_at' => $until]);
    $this->travel(24)->hours();
    Sanctum::actingAs($app->applicant);
    $this->getJson('/api/v1/jobseeker/compare-offers')->assertJsonCount(0, 'data.items');
    $this->postJson($url, ['days' => 1])->assertConflict();
});
test('offer delivery respects disabled channels and quiet hours', function () {
    [$app] = batchOffer();
    $candidate = $app->applicant;
    $candidate->forceFill(['in_app_offers' => false, 'email_offers' => false])->save();
    $this->artisan('jobs:deadline-reminders');
    Notification::assertNothingSent();
    $candidate->forceFill(['in_app_offers' => true, 'notification_timezone' => 'Asia/Bangkok', 'urgent_override' => false, 'quiet_start' => now('Asia/Bangkok')->subHour()->format('H:i'), 'quiet_end' => now('Asia/Bangkok')->addHour()->format('H:i')])->save();
    $this->artisan('jobs:deadline-reminders');
    $notice = Notification::sent($candidate, DeadlineNotification::class)->first();
    expect($notice->withDelay($candidate, 'database'))->not->toBeNull()
        ->and($notice->shouldSend($candidate, 'mail'))->toBeFalse();
});
