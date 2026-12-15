<?php

use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

test('invitation decisions are scoped, final, expiring and count actual applications', function () {
    $a = JobApplication::factory()->create();
    $owner = $a->jobListing->employer;
    $candidate = $a->applicant;
    Sanctum::actingAs($candidate);
    $this->postJson("/api/v1/jobseeker/applications/{$a->id}/talent")->assertOk();
    $member = DB::table('talent_memberships')->value('id');
    $pool = '/api/v1/employer/talent';
    $inbox = '/api/v1/jobseeker/invitations';
    foreach (['accepted', 'declined', 'cancelled', 'expired'] as $status) {
        $job = JobListing::factory()->published()->create(['employer_id' => $owner->id, 'application_deadline' => null]);
        $url = "/$member/$job->id";
        Sanctum::actingAs($owner);
        $this->postJson("$pool/$member/invite", ['listing' => $job->id])->assertOk();
        $this->putJson("$pool/invitations$url", ['status' => 'accepted'])->assertUnprocessable();
        if ($status === 'cancelled') {
            $this->putJson("$pool/invitations$url", compact('status'))->assertOk();

            continue;
        }
        Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
        $this->putJson($inbox.$url, ['status' => 'accepted'])->assertNotFound();
        Sanctum::actingAs($candidate);
        if ($status === 'expired') {
            $this->travel(15)->days();
        } else {
            $this->putJson($inbox.$url, compact('status'))->assertOk();
        }
        $this->putJson($inbox.$url, ['status' => 'declined'])->assertConflict();
        if ($status === 'accepted') {
            JobApplication::factory()->create(['applicant_id' => $candidate->id, 'job_listing_id' => $job->id]);
        }
    }
    $this->getJson($inbox)->assertJsonStructure(['data' => ['items' => [['invitedAt', 'expiresAt']]]])->assertJsonFragment(['status' => 'expired'])->assertJsonFragment(['status' => 'cancelled']);
    $this->getJson($inbox.'?status=declined&page=7')->assertJsonCount(1, 'data.items')->assertJsonPath('data.counts.accepted', 1)->assertJsonPath('data.page', 1);
    $this->getJson($inbox.'?listing=neverMatch999&name=missing&date=2025-01-01')->assertJsonCount(0, 'data.items');
    $this->getJson($inbox.'?page=0')->assertUnprocessable();
    Sanctum::actingAs($owner);
    $this->getJson("$pool/invitations")->assertJsonFragment(['applied' => true]);
});

test('refresh times include pending invitations outside the visible filter and membership expiry', function () {
    $this->travelTo(now('UTC')->startOfDay());
    $a = JobApplication::factory()->create();
    Sanctum::actingAs($a->applicant);
    $this->postJson("/api/v1/jobseeker/applications/{$a->id}/talent")->assertOk();
    $member = DB::table('talent_memberships')->value('id');
    $job = JobListing::factory()->published()->create(['employer_id' => $a->jobListing->employer_id, 'application_deadline' => null]);
    DB::table('talent_invitations')->insert(['membership_id' => $member, 'listing_id' => $job->id, 'status' => 'pending', 'invited_at' => now()->subDays(14)->addSeconds(10)]);
    $path = '/api/v1/jobseeker/invitations';
    $this->getJson($path.'?status=expired')->assertJsonCount(0, 'data.items')->assertJsonPath('data.nextRefreshAt', now()->addSeconds(10)->toISOString());
    $this->travel(10)->seconds();
    $this->getJson($path.'?status=pending')->assertJsonPath('data.counts.expired', 1)->assertJsonCount(0, 'data.items');
    $job->update(['application_deadline' => now('Asia/Bangkok')->toDateString()]);
    DB::table('talent_invitations')->update(['invited_at' => now()]);
    $midnight = now('Asia/Bangkok')->addDay()->startOfDay()->utc()->toISOString();
    $this->getJson($path)->assertJsonPath('data.nextRefreshAt', $midnight)->assertJsonPath('data.items.0.expiresAt', $midnight);
    DB::table('talent_memberships')->update(['expires_at' => now()->addMinute()]);
    $this->getJson($path)->assertJsonPath('data.nextRefreshAt', now()->addMinute()->toISOString());
    $this->travel(1)->minute();
    $this->getJson($path)->assertJsonCount(0, 'data.items')->assertJsonPath('data.nextRefreshAt', null);
});
