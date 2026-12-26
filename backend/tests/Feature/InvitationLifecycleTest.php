<?php

use App\Infrastructure\Notifications\IdempotentApplicationMailChannel;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\DeadlineNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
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

test('pending invitations notify once within 48 hours and recheck eligibility at delivery', function () {
    Notification::fake();
    $this->travelTo(now('UTC')->startOfDay());
    $a = JobApplication::factory()->create();
    $candidate = $a->applicant;
    $candidate->forceFill(['email_deadlines' => true, 'in_app_deadlines' => true])->save();
    Sanctum::actingAs($candidate);
    $this->postJson("/api/v1/jobseeker/applications/{$a->id}/talent")->assertOk();
    $member = DB::table('talent_memberships')->value('id');
    $job = JobListing::factory()->published()->create(['employer_id' => $a->jobListing->employer_id, 'application_deadline' => null]);
    DB::table('talent_invitations')->insert(['membership_id' => $member, 'listing_id' => $job->id, 'status' => 'pending', 'invited_at' => now()]);
    $this->travel(12 * 86400 - 1)->seconds();
    $this->artisan('jobs:deadline-reminders');
    Notification::assertNothingSentTo($candidate);
    $this->travel(1)->second();
    $candidate->forceFill(['email_deadlines' => false, 'in_app_deadlines' => false])->save();
    $this->artisan('jobs:deadline-reminders');
    Notification::assertNothingSentTo($candidate);
    $candidate->forceFill(['email_deadlines' => true, 'in_app_deadlines' => true])->save();
    $this->artisan('jobs:deadline-reminders');
    $this->artisan('jobs:deadline-reminders');
    $sent = Notification::sent($candidate, DeadlineNotification::class);
    expect($sent)->toHaveCount(1);
    $notice = $sent->first();
    expect($notice->via($candidate))->toEqual([IdempotentApplicationMailChannel::class, 'database'])
        ->and($notice->toArray($candidate)['type'])->toBe('talent_invitation')
        ->and($notice->toMail($candidate)->actionUrl)->toEndWith('/jobseeker/applications?invite_status=pending#invitations')
        ->and($notice->shouldSend($candidate, 'database'))->toBeTrue();
    $candidate->forceFill(['email_deadlines' => false]);
    expect($notice->shouldSend($candidate, IdempotentApplicationMailChannel::class))->toBeFalse();
    foreach (['accepted', 'declined', 'cancelled'] as $status) {
        DB::table('talent_invitations')->update(compact('status'));
        expect($notice->shouldSend($candidate, 'database'))->toBeFalse();
    }
    DB::table('talent_invitations')->update(['status' => 'pending']);
    $this->travel(2)->days();
    expect($notice->shouldSend($candidate, 'database'))->toBeFalse();
});

test('earlier listing and consent deadlines trigger reminders but applications and withdrawals suppress them', function () {
    Notification::fake();
    $this->travelTo(now('UTC')->startOfDay());
    $a = JobApplication::factory()->create();
    $candidate = $a->applicant;
    $candidate->forceFill(['in_app_deadlines' => true, 'email_deadlines' => false])->save();
    Sanctum::actingAs($candidate);
    $this->postJson("/api/v1/jobseeker/applications/{$a->id}/talent")->assertOk();
    $member = DB::table('talent_memberships')->value('id');
    $jobs = JobListing::factory()->published()->count(3)->create(['employer_id' => $a->jobListing->employer_id, 'application_deadline' => null]);
    foreach ($jobs as $job) {
        DB::table('talent_invitations')->insert(['membership_id' => $member, 'listing_id' => $job->id, 'status' => 'pending', 'invited_at' => now()]);
    }
    $jobs[0]->update(['application_deadline' => now('Asia/Bangkok')->addDay()->toDateString()]);
    JobApplication::factory()->create(['job_listing_id' => $jobs[2]->id, 'applicant_id' => $candidate->id]);
    $notices = fn () => Notification::sent($candidate, DeadlineNotification::class)->filter(fn ($n) => str_starts_with($n->event, 'invitation:'));
    $this->artisan('jobs:deadline-reminders');
    expect($notices())->toHaveCount(1);
    $notice = $notices()->first();
    expect($notice->via($candidate))->toBe(['database']);
    $jobs[0]->update(['application_deadline' => null]);
    expect($notice->shouldSend($candidate, 'database'))->toBeFalse();
    DB::table('talent_memberships')->update(['expires_at' => now()->addHours(48)]);
    $this->artisan('jobs:deadline-reminders');
    expect($notices())->toHaveCount(2);
    $this->deleteJson("/api/v1/jobseeker/consents/$member")->assertOk();
    expect($notices()->last()->shouldSend($candidate, 'database'))->toBeFalse();
});
