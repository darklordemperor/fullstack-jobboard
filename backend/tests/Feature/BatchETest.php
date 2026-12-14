<?php

use App\Infrastructure\Persistence\Eloquent\EloquentJobApplicationTimeline;
use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;

test('analytics lookup paginates literal matches and excludes unrelated listings', function () {
    $job = JobListing::factory()->published()->create(['title' => '100% Engineer']);
    JobListing::factory()->published()->count(15)->create(['employer_id' => $job->employer_id, 'title' => $job->title]);
    JobListing::factory()->published()->create(['employer_id' => $job->employer_id, 'title' => '100X Engineer']);
    $other = JobListing::factory()->published()->create(['title' => $job->title]);
    $p = '/api/v1/employer/workday/analytics';
    $url = $p.'/listings?search=100%25';
    $this->actingAs($job->employer)->getJson($url)->assertOk()->assertJsonCount(15, 'data.items')->assertJsonPath('data.more', true)->assertJsonPath('data.items.0.id', $job->id);
    $this->getJson($url.'&page=2')->assertJsonCount(1, 'data.items')->assertJsonPath('data.more', false);
    $this->getJson($p.'?from=2026-12-01&to=2026-12-13')->assertJsonCount(0, 'data.listings');
    $this->getJson($p.'?from=2026-12-01&to=2026-12-13&listing='.$job->id)->assertJsonCount(1, 'data.listings');
    $this->getJson($url, ['X-Recruiting-Workspace' => (string) $other->employer_id])->assertForbidden();
});
test('timeline references resolve the exact private interview and historical offer', function () {
    $user = User::factory()->create(['role' => 'jobseeker']);
    $a = JobApplication::factory()->create(['applicant_id' => $user->id]);
    $p = '/api/v1/jobseeker/activity/'.$a->id.'?event=';
    $this->actingAs($user);
    foreach ([1, 2] as $i) {
        $interview = DB::table('interviews')->insertGetId(['job_application_id' => $a->id, 'candidate_id' => $user->id, 'employer_id' => $a->jobListing->employer_id, 'status' => 'cancelled', 'location' => 'Room '.$i, 'notes' => 'sensitive', 'duration_minutes' => 60, 'scheduled_at' => now(), 'timezone' => 'Asia/Bangkok']);
        app(EloquentJobApplicationTimeline::class)->record($a->id, 'interview_scheduled', now()->toImmutable(), interviewId: $interview);
        $event = DB::table('job_application_timeline_events')->where('interview_id', $interview)->value('id');
        $offer = DB::table('job_offers')->insertGetId(['job_application_id' => $a->id, 'offer_key' => str_repeat((string) $i, 32), 'status' => 'declined', 'sent_at' => now(), 'terms' => 'Terms '.$i]);
        $events[$i] = [$event, $offer];
    }
    foreach ($events as $i => [$event,$offer]) {
        $this->getJson($p.'activity-'.$event)->assertJsonPath('data.description', 'Room '.$i)->assertDontSee('sensitive');
        $this->getJson($p.'outcome-'.$offer)->assertJsonPath('data.description', 'Terms '.$i);
    }
    DB::table('interviews')->where('id', $interview)->delete();
    $this->getJson($p.'activity-'.$event)->assertNotFound();
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->getJson($p.'sent-'.$offer)->assertNotFound()->assertDontSee('Terms');
});

test('scheduled moves recheck the approved set and only execute once', function (string $case, string $status) {

    $this->travelTo(now('UTC')->setTime(3, 0));

    $job = JobListing::factory()->published()->create();
    $owner = $job->employer_id;
    $recruiter = User::factory()->create(['role' => 'employer']);
    DB::table('recruiting_team_members')->insert(['owner_id' => $owner, 'member_id' => $recruiter->id, 'invited_email' => $recruiter->email, 'manage_applications' => true, 'manage_listings' => false, 'status' => 'active']);
    foreach ([$owner, $owner] as $assigned) {
        $id = DB::table('job_applications')->insertGetId(['job_listing_id' => $job->id, 'applicant_id' => User::factory()->create(['role' => 'jobseeker'])->id, 'assigned_recruiter_id' => $assigned, 'status' => 'submitted', 'cover_letter' => 'Test', 'created_at' => now()->subDays(3)]);
    }

    $tomorrow = now('Asia/Bangkok')->addDay()->toDateString();
    DB::table('recruiter_availability')->insert(['user_id' => $owner, 'rules' => json_encode(['timezone' => 'Asia/Bangkok', 'weekdays' => range(1, 7), 'opensAt' => '08:00', 'closesAt' => '17:00', 'daysOff' => [$tomorrow], 'bufferMinutes' => 0])]);

    $url = '/api/v1/employer/workday/reassignments';
    $this->actingAs($recruiter)->getJson($url, ['X-Recruiting-Workspace' => (string) $owner])->assertForbidden();
    $data = ['date' => $tomorrow, 'excluded' => []];
    $preview = $this->actingAs($job->employer)->postJson('/api/v1/employer/workday/rebalance', $data)->assertJsonCount(2, 'data.moves')->json('data');
    $this->postJson($url, $data + ['token' => str_repeat('a', 64)])->assertConflict();
    $data['token'] = $preview['token'];
    $plan = $this->postJson($url, $data)->assertOk()->json('data.id');
    $this->postJson($url, $data)->assertConflict();
    $this->actingAs($recruiter)->deleteJson($url.'/'.$plan)->assertNotFound();
    $this->actingAs($job->employer)->getJson($url)->assertJsonCount(2, 'data.items.0.moves');
    $this->artisan('applications:run-reassignments')->assertSuccessful();
    expect(DB::table('reassignment_plans')->value('status'))->toBe('pending');
    if ($case === 'cancel') {
        $this->deleteJson($url.'/'.$plan)->assertOk();
    }
    if ($case === 'leave') {
        DB::table('recruiter_availability')->insert(['user_id' => $recruiter->id, 'rules' => DB::table('recruiter_availability')->value('rules')]);
    }
    if ($case === 'changed') {
        DB::table('job_applications')->where('id', $id)->update(['assigned_recruiter_id' => null]);
    }
    if ($case === 'access') {
        DB::table('recruiting_team_members')->update(['manage_applications' => false]);
    }
    if ($case === 'capacity') {
        DB::table('assignment_rules')->insert(['enabled' => true, 'employer_id' => $owner, 'hours' => 1, 'automatic' => true, 'capacities' => json_encode([$recruiter->id => 1])]);
    }
    if ($case === 'owner') {
        DB::table('users')->where('id', $owner)->update(['suspended_at' => now()]);
    }
    $this->travelTo(now('UTC')->addDay()->setTime(2, 0));
    foreach ([1, 2] as $i) {
        $this->artisan('applications:run-reassignments')->assertSuccessful();
    }
    if ($case === 'changed') {
        $conflicts = json_decode(DB::table('reassignment_plans')->value('conflicts'), true);
        expect(array_column($conflicts, 'id'))->toContain($id);
    }
    expect(DB::table('reassignment_plans')->value('status'))->toBe($status)
        ->and(DB::table('job_applications')->where('assigned_recruiter_id', $recruiter->id)->count())->toBe($case === 'ok' ? 2 : 0);
})->with([['ok', 'completed'], ['cancel', 'cancelled'], ['changed', 'skipped'], ['leave', 'skipped'], ['access', 'skipped'], ['capacity', 'skipped'], ['owner', 'revoked']]);

test('recommendations retain literal punctuation, unicode case pairs and zero-score ties', function () {
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    DB::table('career_profiles')->insert(['jobseeker_id' => $candidate->id, 'details' => json_encode(['skills' => ['Skill++', '日本語', 'ระบบ Rust']])]);
    $old = [];
    foreach (['ſKill++', '日本語', 'ระบบ RUST'] as $title) {
        $old[] = JobListing::factory()->published()->create(['title' => $title, 'published_at' => now()->subDay()])->id;
    }
    JobListing::factory()->published()->count(100)->create(['title' => 'Other', 'description' => 'General', 'published_at' => now()]);
    $items = app(JobRecommendations::class)->forCandidate($candidate->id);
    expect(array_column(array_slice($items, 0, 3), 'id'))->toBe(array_reverse($old))->and($items[0]['reasons'])->toBe(['skills'])->and($items[3]['score'])->toBe(0)->and($items)->toHaveCount(10);
});
