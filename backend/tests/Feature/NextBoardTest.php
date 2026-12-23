<?php

use App\Domain\JobListings\Entities\SavedJobSearch;
use App\Domain\JobListings\ValueObjects\JobListingSearchCriteria;
use App\Infrastructure\Notifications\QuietHours;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\ApplicationMessageReceived;
use App\Notifications\DeadlineNotification;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;

test('rejects inverted salary bounds but accepts equal or open bounds', function () {
    $this->getJson('/api/v1/job-listings?salaryFloor=2&salaryCap=1')->assertStatus(422);
    $this->getJson('/api/v1/job-listings?salaryFloor=2&salaryCap=2')->assertOk();
    $this->getJson('/api/v1/job-listings?salaryFloor=2')->assertOk();
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->postJson('/api/v1/jobseeker/saved-searches', ['name' => 'A', 'filters' => ['salaryFloor' => 2, 'salaryCap' => 1]])->assertStatus(422);
});

test('dismissal history and undo belong to the current candidate', function () {
    $a = User::factory()->create(['role' => 'jobseeker']);
    $b = User::factory()->create(['role' => 'jobseeker']);
    $id = JobListing::factory()->published()->create()->id;
    $p = '/api/v1/jobseeker/dismissed';
    $this->actingAs($a)->deleteJson('/api/v1/jobseeker/recommendations/'.$id)->assertOk();
    $this->actingAs($b)->deleteJson($p.'/'.$id)->assertOk();
    $this->actingAs($a)->getJson($p)->assertJsonCount(1, 'data.items');
    $this->deleteJson($p.'/'.$id)->assertOk();
    $this->getJson($p)->assertJsonCount(0, 'data.items');
});

test('recent views are unique private and removable', function () {
    $id = JobListing::factory()->published()->create()->id;
    $p = '/api/v1/jobseeker/recent';
    $a = User::factory()->create(['role' => 'jobseeker']);
    $this->actingAs($a)->putJson($p.'/'.$id)->assertOk();
    $this->putJson($p.'/'.$id)->assertOk();
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->deleteJson($p)->assertOk();
    $this->actingAs($a)->getJson($p)->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.active', true);
    $this->deleteJson($p.'/'.$id)->assertOk();
    $this->getJson($p)->assertJsonCount(0, 'data.items');
});

test('bookmark notes are private and can be erased', function () {
    $id = JobListing::factory()->published()->create()->id;
    $p = '/api/v1/jobseeker/notes';
    $a = User::factory()->create(['role' => 'jobseeker']);
    $data = ['note' => 'private', 'priority' => 'high'];
    $this->actingAs($a)->postJson('/api/v1/jobseeker/saved-jobs/'.$id)->assertSuccessful();
    $data['version'] = $this->getJson($p)->json('data.items.0.version');
    $this->putJson($p.'/'.$id, $data)->assertOk();
    $this->getJson($p)->assertJsonPath('data.items.0.note', 'private');
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->putJson($p.'/'.$id, $data)->assertNotFound();
    $this->actingAs($a)->putJson($p.'/'.$id, ['version' => $this->getJson($p)->json('data.items.0.version'), 'note' => null, 'priority' => 'low'])->assertOk();
    $this->getJson($p)->assertJsonPath('data.items.0.note', null);
});

test('calendar returns only the current candidate deadlines', function () {
    $id = JobListing::factory()->published()->create(['application_deadline' => now()->addDay()->toDateString()])->id;
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->postJson('/api/v1/jobseeker/saved-jobs/'.$id)->assertSuccessful();
    $p = '/api/v1/jobseeker/calendar';
    $this->getJson($p)->assertJsonPath('data.items.0.key', 'job-'.$id)->assertJsonPath('data.items.0.href', '/jobseeker/browse/'.$id);
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->getJson($p)->assertJsonCount(0, 'data.items');
});

test('quiet hours defer across midnight, bypass deadlines and suppress retries', function () {
    $this->travelTo(now('UTC')->setTime(16, 0));
    $u = User::factory()->create();
    $this->actingAs($u)->putJson('/api/v1/notifications/preferences', ['emailInterviews' => true, 'emailOffers' => true, 'quietStart' => '22:00', 'quietEnd' => '07:00', 'timezone' => 'Asia/Bangkok', 'urgentOverride' => true])->assertOk();
    $u->refresh();
    $notice = new ApplicationMessageReceived(1, 'Job', 'jobseeker');
    $notice->id = 'quiet-test';
    expect($notice->withDelay($u, 'database')->diffInHours(now('UTC'), true))->toEqual(8);
    $deadline = new DeadlineNotification('saved:1:24', 'A', 'B', '/');
    expect($deadline->withDelay($u, 'database'))->toBeNull();
    $count = 0;
    $next = function () use (&$count) {
        $count++;
    };
    $middleware = $notice->middleware($u, 'database')[0];
    $this->travel(8)->hours();
    foreach ([1, 2] as $try) {
        $middleware->handle(new SendQueuedNotifications($u, $notice, ['database']), $next);
    }
    expect($count)->toBe(1);
    $this->getJson('/api/v1/notifications/deferred')->assertJsonCount(1, 'data.items');
});

test('zero capacity retains work for manual review until a slot opens', function () {
    $job = JobListing::factory()->published()->create();
    $user = User::factory()->create(['role' => 'jobseeker']);
    $id = DB::table('job_applications')->insertGetId(['job_listing_id' => $job->id, 'applicant_id' => $user->id, 'status' => 'submitted', 'cover_letter' => 'Test', 'created_at' => now()->subDays(3)]);

    $owner = $job->employer_id;
    $rules = ['hours' => 1, 'enabled' => true, 'automatic' => true, 'capacities' => [$owner => 0]];
    $p = '/api/v1/employer/workday/assignment';
    $this->actingAs($job->employer)->putJson($p, $rules)->assertOk();
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    $this->assertDatabaseHas('assignment_decisions', ['application_id' => $id, 'reason' => 'At capacity']);
    $this->assertDatabaseHas('job_applications', ['id' => $id, 'assigned_recruiter_id' => null]);
    $rules['capacities'][$owner] = 1;
    $this->putJson($p, $rules)->assertOk();
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    $this->assertDatabaseHas('job_applications', ['id' => $id, 'assigned_recruiter_id' => $owner]);
    $this->getJson('/api/v1/employer/workday')->assertJsonPath('data.workloads.0.active', 1)->assertJsonPath('data.decisions.0.code', 'least_loaded')->assertJsonPath('data.decisions.0.recruiterName', $job->employer->name);
    DB::table('assignment_decisions')->where('application_id', $id)->update(['code' => null, 'recruiter_id' => null, 'reason' => "Least active workload · #$owner · 4"]);
    $this->getJson('/api/v1/employer/workday')->assertJsonPath('data.decisions.0.active_count', 4);
});

test('warm recommendations exclude closed jobs and react to new listings', function () {
    $user = User::factory()->create(['role' => 'jobseeker']);
    $job = JobListing::factory()->published()->create();
    $p = '/api/v1/jobseeker/recommendations';
    $this->actingAs($user)->getJson($p)->assertJsonCount(1, 'data.items');
    $job->update(['status' => 'closed']);
    $new = JobListing::factory()->published()->create();
    $this->getJson($p)->assertJsonPath('data.items.0.id', $new->id)->assertJsonCount(1, 'data.items');
});

test('analytics compare Bangkok cohorts and isolate workspaces and permissions', function () {
    $job = JobListing::factory()->published()->create();
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $p = '/api/v1/employer/workday/analytics?from=2026-02-02&to=2026-02-02';
    $this->actingAs($candidate)->getJson($p)->assertForbidden();
    $id = DB::table('job_applications')->insertGetId(['job_listing_id' => $job->id, 'applicant_id' => $candidate->id, 'status' => 'hired', 'cover_letter' => 'Hello', 'source' => 'search', 'created_at' => '2026-02-01 17:00:00', 'status_changed_at' => '2026-02-03 17:00:00']);
    DB::table('job_offers')->insert(['job_application_id' => $id, 'offer_key' => str_repeat('b', 32), 'terms' => 'Example', 'status' => 'accepted', 'sent_at' => '2026-02-03 12:00:00']);
    $this->actingAs($job->employer)->getJson($p)->assertOk()->assertJsonPath('data.current.hires', 1)->assertJsonPath('data.current.daysToHire', 2)->assertJsonPath('data.current.acceptanceRate', 100)->assertJsonPath('data.current.sources.0.name', 'search')->assertJsonPath('data.previous.applications', 0);
    $this->actingAs(User::factory()->create(['role' => 'employer']))->getJson($p)->assertJsonPath('data.current.applications', 0);
    $this->withHeader('X-Recruiting-Workspace', (string) $job->employer_id)->getJson($p)->assertForbidden();
});

test('quiet windows produce delayed database jobs on the notification queue', function () {
    Queue::fake();
    $this->travelTo(now('UTC')->setTime(16, 0));
    $user = User::factory()->create(['quiet_start' => '22:00', 'quiet_end' => '07:00', 'notification_timezone' => 'Asia/Bangkok', 'in_app_application_messages' => true]);
    $user->notify(new ApplicationMessageReceived(1, 'Engineer', 'jobseeker'));
    Queue::assertPushed(SendQueuedNotifications::class, fn ($job) => $job->channels === ['database'] && $job->delay->diffInHours(now('UTC'), true) == 8);
    $this->assertDatabaseCount('notification_deferrals', 1);
});

test('automatic assignment chooses a less busy qualified recruiter before rotation order', function () {
    $job = JobListing::factory()->published()->create();
    $owner = $job->employer_id;
    $recruiter = User::factory()->create(['role' => 'employer']);
    DB::table('recruiting_team_members')->insert(['owner_id' => $owner, 'member_id' => $recruiter->id, 'invited_email' => $recruiter->email, 'manage_applications' => true, 'manage_listings' => false, 'status' => 'active']);
    foreach ([$owner, null] as $assigned) {
        $id = DB::table('job_applications')->insertGetId(['job_listing_id' => $job->id, 'applicant_id' => User::factory()->create(['role' => 'jobseeker'])->id, 'assigned_recruiter_id' => $assigned, 'status' => 'submitted', 'cover_letter' => 'Test', 'created_at' => now()->subDays(3)]);
    }
    $this->actingAs($job->employer)->putJson('/api/v1/employer/workday/assignment', ['hours' => 1, 'enabled' => true, 'automatic' => true])->assertOk();
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    $this->assertDatabaseHas('job_applications', ['id' => $id, 'assigned_recruiter_id' => $recruiter->id]);
});

test('digest previews agree with the scheduled due day', function () {
    foreach (json_decode(file_get_contents(base_path('tests/Fixtures/digest-schedule.json')), true) as [$zone,$frequency,$last,$expected]) {
        $filters = new JobListingSearchCriteria(null, null, [], null, null, 'newest', 1, 10);
        $search = new SavedJobSearch(1, 1, 'test', $filters, null, $last, ['frequency' => $frequency, 'timezone' => $zone, 'time' => '08:00']);
        $at = new DateTimeImmutable('2026-12-12T05:00Z');
        $due = $search->dueDay($at, true);
        if (in_array($expected, ['Due now', 'Instant'])) {
            expect($due)->toBe('2026-12-12');

            continue;
        }
        expect($due)->toBeNull();
        $next = new DateTimeImmutable($expected, new DateTimeZone($zone));
        expect($search->dueDay($next->modify('-1 minute'), true))->toBeNull()->and($search->dueDay($next, true))->toBe($next->format('Y-m-d'));
    }
});

test('history tracking pauses across sessions independently of clearing', function () {
    $user = User::factory()->create(['role' => 'jobseeker']);
    $p = '/api/v1/jobseeker/history-setting';
    $visits = '/api/v1/jobseeker/recent';
    $this->actingAs($user)->getJson($p)->assertJsonPath('data.enabled', true);
    $this->putJson($visits.'/'.JobListing::factory()->published()->create()->id)->assertOk();
    $this->putJson($p, ['enabled' => false])->assertOk();
    $path = $visits.'/'.JobListing::factory()->published()->create()->id;
    $this->actingAs($user->fresh())->putJson($path)->assertOk();
    $this->getJson($visits)->assertJsonCount(1, 'data.items');
    $this->putJson($p, ['enabled' => true])->assertOk();
    $this->putJson($path)->assertOk();
    $this->getJson($visits)->assertJsonCount(2, 'data.items');
    $this->deleteJson($visits)->assertOk();
    $this->getJson($visits)->assertJsonCount(0, 'data.items');
});

test('closure erases only the exported organizer and invalidates delayed work', function () {
    $job = JobListing::factory()->published()->create();
    [$a,$b] = User::factory()->count(2)->create(['role' => 'jobseeker', 'password' => bcrypt('secret-pass')]);
    foreach ([$b, $a] as $u) {
        $pair = ['user_id' => $u->id, 'job_listing_id' => $job->id];
        DB::table('saved_job_listings')->insert($pair + ['note' => 'private'.$u->id, 'priority' => 'high']);
        DB::table('recent_views')->insert($pair + ['seen_at' => now()]);
        DB::table('dismissed_recommendations')->insert($pair);
        $n = new ApplicationMessageReceived(1, 'A', 'jobseeker');
        $n->id = 'delay';
        $m = QuietHours::record($u, $n, 'database', now()->toImmutable());
    }
    $data = json_decode($this->actingAs($a)->get('/api/v1/jobseeker/account-export')->assertOk()->streamedContent(), true)['organizer'];
    expect(array_column($data['bookmarks'], 'note'))->toBe(['private'.$a->id])->and($data['bookmarks'][0]['priority'])->toBe('high')->and($data['deferrals'][0])->not->toHaveKey('delivery_key');
    foreach (['recent', 'deferrals', 'dismissed'] as $k) {
        expect($data[$k])->toHaveCount(1);
    }
    $this->postJson('/api/v1/jobseeker/account-closure', ['confirmed' => true, 'password' => 'secret-pass'])->assertOk();
    $m->handle(new SendQueuedNotifications($a, $n, ['database']), fn () => throw new Exception('reappeared'));
    foreach (['saved_job_listings', 'recent_views', 'dismissed_recommendations', 'notification_deferrals'] as $table) {
        expect(DB::table($table)->pluck('user_id')->all())->toBe([$b->id]);
    }
});

test('deferred attempts respect preferences and expose failures without replaying success', function () {
    $u = User::factory()->create(['in_app_application_messages' => true]);
    $n = new ApplicationMessageReceived(1, 'Job', 'jobseeker');
    $job = new SendQueuedNotifications($u, $n, ['database']);
    foreach (['retry', 'skip'] as $id) {
        $n->id = $id;
        $m = QuietHours::record($u, $n, 'database', now()->toImmutable());
        if ($id === 'skip') {
            DB::table('users')->where('id', $u->id)->update(['in_app_application_messages' => false]);
        } else {
            expect(fn () => $m->handle($job, fn () => throw new RuntimeException('retry')))->toThrow(RuntimeException::class);
            expect(DB::table('notification_deferrals')->value('outcome'))->toBe('failed');
        }
        $count = 0;
        foreach ([1, 2] as $i) {
            $m->handle($job, function () use (&$count) {
                $count++;
            });
        }
        expect($count)->toBe($id === 'skip' ? 0 : 1);
    }
    $this->actingAs($u)->getJson('/api/v1/notifications/deferred')->assertJsonPath('data.items.0.outcome', 'suppressed')->assertJsonPath('data.items.1.outcome', 'processed');
});

test('only owners can apply current rebalance plans with exclusions once', function () {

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
    $apply = $input + ['token' => $plan['token']];
    DB::table('recruiting_team_members')->where('owner_id', $owner)->update(['manage_applications' => false]);
    $this->postJson($url, $apply)->assertStatus(409);
    DB::table('recruiting_team_members')->where('owner_id', $owner)->update(['manage_applications' => true]);
    $this->postJson($url, $apply)->assertOk();
    $this->postJson($url, $apply)->assertStatus(409);
    $this->assertDatabaseHas('job_applications', ['id' => $id, 'assigned_recruiter_id' => $owner]);
    $this->assertDatabaseHas('recruiting_team_activity', ['subject_id' => $plan['moves'][0]['id'], 'action' => 'applications.rebalanced.'.$recruiter->id]);
});

test('analytics details reconcile with scoped periods and listing filters', function () {
    $job = JobListing::factory()->published()->create();
    $other = JobListing::factory()->published()->create();
    $path = '/api/v1/employer/workday/analytics?from=2026-02-02&to=2026-02-02&listing='.$job->id;
    foreach (range(1, 22) as $i) {
        DB::table('job_applications')->insert(['job_listing_id' => $job->id, 'applicant_id' => User::factory()->create()->id, 'status' => 'submitted', 'cover_letter' => 'Test', 'source' => 'search', 'created_at' => $i === 22 ? '2026-02-01 16:59:59' : '2026-02-01 17:00:00']);
    }
    $this->actingAs($other->employer)->getJson($path)->assertJsonCount(0, 'data.current.items');
    $this->getJson($path, ['X-Recruiting-Workspace' => (string) $job->employer_id])->assertForbidden();
    $this->actingAs($job->employer)->getJson($path.'&stage=submitted&source=search&recruiter=Unassigned')->assertOk()->assertJsonPath('data.current.applications', 21)->assertJsonPath('data.current.stages.0.count', 21)->assertJsonPath('data.current.sources.0.applications', 21)->assertJsonPath('data.current.recruiters.0.applications', 21)->assertJsonCount(20, 'data.current.items')->assertJsonCount(1, 'data.previous.items');
    $this->getJson($path.'&page=2')->assertJsonCount(1, 'data.current.items')->assertJsonPath('data.current.lastPage', 2);
    $this->getJson($path.'&source=else')->assertJsonCount(0, 'data.current.items');
    $this->getJson($path.'&page=0')->assertUnprocessable();
});
