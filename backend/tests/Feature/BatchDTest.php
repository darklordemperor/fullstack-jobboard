<?php

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;

test('preview explains blocked work and recalculates restored exclusions', function () {

    $job = JobListing::factory()->published()->create();
    $owner = $job->employer_id;
    $recruiter = User::factory()->create(['role' => 'employer']);
    DB::table('recruiting_team_members')->insert(['owner_id' => $owner, 'member_id' => $recruiter->id, 'invited_email' => $recruiter->email, 'manage_applications' => true, 'manage_listings' => false, 'status' => 'active']);
    foreach ([$owner, $owner] as $assigned) {
        $id = DB::table('job_applications')->insertGetId(['job_listing_id' => $job->id, 'applicant_id' => User::factory()->create(['role' => 'jobseeker'])->id, 'assigned_recruiter_id' => $assigned, 'status' => 'submitted', 'cover_letter' => 'Test', 'created_at' => now()->subDays(3)]);
    }

    $url = '/api/v1/employer/workday/rebalance';
    $this->actingAs($recruiter)->postJson($url, ['excluded' => []], ['X-Recruiting-Workspace' => (string) $owner])->assertForbidden();
    $this->actingAs($job->employer)->putJson('/api/v1/employer/workday/assignment', ['hours' => 1, 'automatic' => false, 'enabled' => true, 'capacities' => [$owner => 0]])->assertOk();
    $input = ['excluded' => [$id]];
    $plan = $this->postJson($url, $input)->assertOk()->assertJsonCount(1, 'data.moves')->json('data');

    $totals = collect($plan['totals'])->keyBy('id');
    expect($totals[$owner]['before'])->toBe(2)->and($totals[$owner]['after'])->toBe(1);
    $this->postJson($url, ['excluded' => []])->assertJsonCount(2, 'data.moves');
    DB::table('recruiting_team_members')->where('owner_id', $owner)->update(['manage_applications' => false]);
    $this->postJson($url, ['excluded' => []])->assertJsonPath('data.blocked.0.reason', 'No available colleague');
});
test('deferred history scopes and pages Bangkok schedules', function () {
    $user = User::factory()->create();
    foreach (range(1, 22) as $i) {
        DB::table('notification_deferrals')->insert(['user_id' => $i === 22 ? User::factory()->create()->id : $user->id, 'delivery_key' => hash('sha256', (string) $i), 'notice' => 'example', 'channel' => 'email', 'outcome' => 'failed', 'failed_at' => now(), 'resume_at' => '2026-12-11 17:00:00']);
    }
    $p = '/api/v1/notifications/deferred?outcome=failed&date=2026-12-12&page=2';
    $this->actingAs($user)->getJson($p.'&channel=email')->assertJsonPath('data.total', 21)->assertJsonCount(1, 'data.items')->assertJsonStructure(['data' => ['items' => [['failed_at']]]]);
    $this->getJson($p.'&channel=in_app')->assertJsonPath('data.total', 0);
    $this->getJson($p.'&channel=invalid')->assertUnprocessable();
});
