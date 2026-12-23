<?php

use App\Application\JobApplications\Contracts\ResumeStorage;
use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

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
test('private drafts survive reload and competing writes require a fresh version', function () {
    $id = JobListing::factory()->published()->create()->id;
    $u = User::factory()->create(['role' => 'jobseeker']);
    $this->actingAs($u)->postJson('/api/v1/jobseeker/saved-jobs/'.$id)->assertSuccessful();
    $p = '/api/v1/jobseeker/notes';
    $draft = ['version' => $this->getJson($p)->json('data.items.0.version'), 'note' => 'work', 'priority' => 'high', 'mode' => 'draft'];
    $this->putJson($p.'/'.$id, $draft)->assertOk();
    $row = $this->getJson($p)->assertJsonPath('data.items.0.note', null)->assertJsonPath('data.items.0.draft.note', 'work')->json('data.items.0');
    $this->putJson($p.'/'.$id, $draft)->assertStatus(409);
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->getJson($p)->assertJsonCount(0, 'data.items');
    $this->actingAs($u)->putJson($p.'/'.$id, ['mode' => 'discard', 'version' => $row['version']] + $draft)->assertOk();
    $this->getJson($p)->assertJsonPath('data.items.0.draft', null);
});
test('file maintenance retains live references and retries storage errors', function () {
    $disk = Storage::fake('local');
    $path = 'resumes/123/shared.pdf';
    $disk->put($path, 'test');
    $id = DB::table('candidate_resume_purges')->insertGetId(['path' => $path]);
    $application = JobApplication::factory()->create(['resume_path' => $path]);
    $this->artisan('accounts:purge-resumes')->assertSuccessful();
    $disk->assertExists($path);
    DB::table('job_applications')->where('id', $application->id)->update(['resume_path' => null]);
    $storage = ResumeStorage::class;
    $this->mock($storage, fn ($mock) => $mock->shouldReceive('delete')->once()->andThrow(new RuntimeException('unavailable')));
    $this->artisan('accounts:purge-resumes')->assertFailed();
    $this->assertDatabaseHas('maintenance_failures', ['item_id' => $id, 'command' => 'accounts:purge-resumes']);
    app()->forgetInstance($storage);
    $this->artisan('accounts:purge-resumes')->assertSuccessful();
    $disk->assertMissing($path);
    $this->assertDatabaseCount('maintenance_failures', 0);
    $this->assertDatabaseCount('candidate_resume_purges', 0);
    $this->artisan('accounts:purge-resumes')->assertSuccessful();
});
test('candidate activity combines milestones and hides message text and internal tasks', function () {
    $u = User::factory()->create(['role' => 'jobseeker']);
    $app = JobApplication::factory()->create(['applicant_id' => $u->id]);
    $url = '/api/v1/job-applications/'.$app->id;
    DB::table('application_messages')->insert(['job_application_id' => $app->id, 'author_id' => $u->id, 'author_name' => 'test', 'author_role' => 'jobseeker', 'client_key' => fake()->uuid(), 'body' => 'private text', 'created_at' => now()->subHour()]);
    foreach (['jobseeker', 'employer'] as $role) {
        DB::table('onboarding_tasks')->insert(['job_application_id' => $app->id, 'responsible' => $role, 'offer_key' => str_repeat('a', 32), 'title' => 'private task', 'due_on' => today(), 'completed_at' => now()]);
    }
    $this->actingAs($u)->getJson($url)->assertOk()->assertDontSee('private text')->assertDontSee('private task');
    $this->getJson($url.'?group=message')->assertJsonPath('data.timeline.items.0.type', 'message_posted')->assertJsonCount(1, 'data.timeline.items');
    $this->getJson($url.'?group=onboarding')->assertJsonCount(1, 'data.timeline.items');
    $this->getJson($url.'?group=notes')->assertUnprocessable();
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->getJson($url.'?group=message')->assertForbidden();
});
test('forecast flags leave and interviews for active applications before redistribution', function () {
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
    DB::table('interviews')->insert(['employer_id' => $owner, 'job_application_id' => $id, 'candidate_id' => DB::table('job_applications')->where('id', $id)->value('applicant_id'), 'scheduled_at' => now('UTC')->addDay(), 'timezone' => 'Asia/Bangkok', 'duration_minutes' => 60, 'location' => 'Online']);
    $url = '/api/v1/employer/workday/forecast?days=';
    $this->actingAs($recruiter)->getJson($url.'7', ['X-Recruiting-Workspace' => (string) $owner])->assertForbidden();
    $this->actingAs($job->employer)->getJson($url.'8')->assertUnprocessable();
    foreach ([7, 14, 30] as $days) {
        $rows = $this->getJson($url.$days)->assertJsonCount(2 * $days, 'data.items')->json('data.items');
        $row = collect($rows)->where('member', $owner)->firstWhere('date', $tomorrow);
        expect($row['risk'])->toBeTrue()->and($row['interviewMinutes'])->toBe(60);
    }
    $this->postJson('/api/v1/employer/workday/rebalance', ['date' => $tomorrow, 'excluded' => []])->assertJsonCount(2, 'data.moves');
});
test('ranking includes older literal matches and refreshes saved signals without duplicate history', function () {
    $u = User::factory()->create(['role' => 'jobseeker']);
    DB::table('career_profiles')->insert(['jobseeker_id' => $u->id, 'details' => json_encode(['skills' => ['C++', 'ภาษาไทย']])]);
    $first = JobListing::factory()->published()->create(['title' => 'Senior c++', 'published_at' => now()->subDays(15)]);
    $second = JobListing::factory()->published()->create(['title' => 'ภาษาไทย', 'published_at' => now()->subDays(14)]);
    JobListing::factory()->published()->count(15)->create(['title' => 'Other', 'published_at' => now()]);
    $s = app(JobRecommendations::class);
    $rows = $s->forCandidate($u->id);
    expect($rows)->toHaveCount(10)->and(array_column(array_slice($rows, 0, 2), 'id'))->toBe([$second->id, $first->id]);
    DB::table('saved_job_listings')->insert(['job_listing_id' => $second->id, 'user_id' => $u->id]);
    $ranked = $s->forCandidate($u->id);
    expect($ranked[0]['id'])->toBe($second->id)->and($ranked[0]['reasons'])->toContain('skills', 'category');
    DB::table('dismissed_recommendations')->insert(['job_listing_id' => $second->id, 'user_id' => $u->id]);
    expect(array_column($s->forCandidate($u->id), 'id'))->not->toContain($second->id);
});
