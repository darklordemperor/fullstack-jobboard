<?php

use App\Models\JobApplication;
use App\Models\User;
use App\Notifications\DeadlineNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

test('consents are private, renewable and exported without recruiter notes', function () {
    $a = JobApplication::factory()->create();
    Sanctum::actingAs($a->applicant);
    $path = '/api/v1/jobseeker/consents';
    $this->postJson("/api/v1/jobseeker/applications/{$a->id}/talent")->assertOk();
    $id = $this->getJson($path)->assertJsonPath('data.items.0.days', 90)->json('data.items.0.id');
    DB::table('talent_memberships')->update(['notes' => 'internal secret', 'consented_at' => null]);
    $this->travel(10)->days();
    $this->getJson($path)->assertJsonPath('data.items.0.days', 80);
    $export = $this->getJson('/api/v1/jobseeker/account-export')->assertOk()->streamedContent();
    expect($export)->not->toContain('internal secret');
    expect(json_decode($export, true)['consents'][0]['id'])->toBe($id);
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->deleteJson("$path/$id")->assertNotFound();
    Sanctum::actingAs($a->applicant);
    $this->putJson("$path/$id")->assertOk();
    $this->getJson($path)->assertJsonPath('data.items.0.days', 90);
    $this->travel(91)->days();
    $this->putJson("$path/$id")->assertNotFound();
});

test('consent reminder respects preferences, expiry, renewal and duplicate delivery', function () {
    Notification::fake();
    $a = JobApplication::factory()->create();
    $u = $a->applicant;
    Sanctum::actingAs($u);
    $this->postJson("/api/v1/jobseeker/applications/{$a->id}/talent")->assertOk();
    $id = DB::table('talent_memberships')->value('id');
    $u->forceFill(['in_app_deadlines' => false, 'email_deadlines' => false])->save();
    $this->travel(83)->days();
    $this->artisan('jobs:deadline-reminders');
    Notification::assertNothingSentTo($u);
    $u->forceFill(['in_app_deadlines' => true])->save();
    $this->artisan('jobs:deadline-reminders');
    $this->artisan('jobs:deadline-reminders');
    $sent = Notification::sent($u, DeadlineNotification::class);
    expect($sent)->toHaveCount(1);
    $notice = $sent->first();
    expect($notice->toArray($u)['url'])->toEndWith("#consent-$id");
    expect($notice->shouldSend($u, 'database'))->toBeTrue();
    $this->putJson("/api/v1/jobseeker/consents/$id")->assertOk();
    expect($notice->shouldSend($u, 'database'))->toBeFalse();
});

test('searchable talent pool entries disappear immediately on withdrawal', function () {
    $a = JobApplication::factory()->create();
    Sanctum::actingAs($a->applicant);
    $this->postJson("/api/v1/jobseeker/applications/{$a->id}/talent")->assertOk();
    $id = DB::table('talent_memberships')->value('id');
    DB::table('talent_memberships')->update(['tags' => 'Thai language']);
    Sanctum::actingAs($a->jobListing->employer);
    $url = '/api/v1/employer/talent?search=Thai';
    $this->getJson($url)->assertOk()->assertJsonPath('data.items.0.id', $id);
    $this->getJson($url.'&skill=absent')->assertJsonCount(0, 'data.items');
    Sanctum::actingAs($a->applicant);
    $this->deleteJson("/api/v1/jobseeker/consents/$id")->assertOk();
    Sanctum::actingAs($a->jobListing->employer);
    $this->getJson($url)->assertJsonCount(0, 'data.items');
});

it('keeps the pool page count aligned with visibility and search', function () {
    $first = JobApplication::factory()->create();
    $owner = User::findOrFail($first->jobListing->employer_id);
    foreach (JobApplication::factory()->count(21)->create(['job_listing_id' => $first->job_listing_id]) as $index => $a) {
        DB::table('talent_memberships')->insert(['owner_id' => $owner->id, 'candidate_id' => $a->applicant_id, 'application_id' => $a->id, 'expires_at' => now()->addDay(), 'tags' => 'sample']);
        if ($index === 0) {
            $a->applicant->forceFill(['suspended_at' => now()])->save();
        }
        if ($index === 1) {
            $a->applicant->forceFill(['closed_at' => now()])->save();
        }
    }
    Sanctum::actingAs($owner);
    foreach (['', '?search=sample'] as $filter) {
        $this->getJson('/api/v1/employer/talent'.$filter)->assertOk()->assertJsonPath('data.lastPage', 1)->assertJsonCount(19, 'data.items');
    }
});
