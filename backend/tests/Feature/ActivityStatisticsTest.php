<?php

use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;

function person(string $role, array $values = []): User
{
    return User::factory()->create(['role' => $role, ...$values])->fresh();
}

function activeAccounts(string $role): array
{
    return DB::table('activity_totals')->where('role', $role)->orderBy('day')->get()
        ->mapWithKeys(fn (object $row): array => [substr($row->day, 0, 10) => (int) $row->active_accounts])->all();
}

function viewsOf(JobListing $listing): int
{
    return (int) DB::table('job_view_totals')->where('job_listing_id', $listing->id)->sum('views');
}

beforeEach(function () {
    // 01:00 in Bangkok on 10 November, still 9 November in UTC.
    $this->travelTo('2026-11-09 18:00:00');
});

test('an account is counted once per Bangkok day', function () {
    [$first, $second] = [person('jobseeker'), person('jobseeker')];
    foreach ([$first, $first, $second] as $user) {
        $this->actingAs($user->fresh())->getJson('/api/v1/jobseeker/recent')->assertOk();
    }
    $this->actingAs(person('employer'))->getJson('/api/v1/employer/job-listings')->assertOk();
    $this->actingAs(person('admin'))->getJson('/api/v1/admin/dashboard')->assertOk();
    $this->travelTo('2026-11-10 17:00:00');
    $this->actingAs($first->fresh())->getJson('/api/v1/jobseeker/recent')->assertOk();

    expect(activeAccounts('jobseeker'))->toBe(['2026-11-10' => 2, '2026-11-11' => 1])
        ->and(activeAccounts('employer'))->toBe(['2026-11-10' => 1])
        ->and(activeAccounts('admin'))->toBe([])
        ->and($first->fresh()->last_active_on)->toBe('2026-11-11');
});

test('jobseekers who turned off view history leave no trace in the statistics', function () {
    $listing = JobListing::factory()->published()->create();
    $user = person('jobseeker');
    $this->actingAs($user)->getJson('/api/v1/jobseeker/recent')->assertOk();
    expect($user->fresh()->last_active_on)->toBe('2026-11-10');

    $this->putJson('/api/v1/jobseeker/history-setting', ['enabled' => false])->assertOk();
    expect($user->fresh()->last_active_on)->toBeNull();

    $this->travelTo('2026-11-11 05:00:00');
    $this->actingAs($user->fresh())->putJson("/api/v1/jobseeker/recent/{$listing->id}")->assertOk();
    $this->postJson("/api/v1/job-listings/{$listing->id}/views")->assertOk();

    expect(viewsOf($listing))->toBe(0)
        ->and($user->fresh()->last_active_on)->toBeNull()
        ->and(activeAccounts('jobseeker'))->toBe(['2026-11-10' => 1]);
});

test('closing an account clears its last active date', function () {
    $user = person('jobseeker', ['password' => bcrypt('secret-pass')]);
    $this->actingAs($user)->getJson('/api/v1/jobseeker/recent')->assertOk();
    $export = json_decode($this->get('/api/v1/jobseeker/account-export')->assertOk()->streamedContent(), true);
    expect($export['profile']['lastActiveOn'])->toBe('2026-11-10');

    $this->postJson('/api/v1/jobseeker/account-closure', ['confirmed' => true, 'password' => 'secret-pass'])->assertOk();

    expect($user->fresh()->last_active_on)->toBeNull();
});

test('a job view counts once a day per jobseeker, and guests are counted without a name', function () {
    $listing = JobListing::factory()->published()->create();
    $user = person('jobseeker');
    $view = fn () => $this->actingAs($user->fresh())->putJson("/api/v1/jobseeker/recent/{$listing->id}")->assertOk();
    $view();
    $view();
    expect(viewsOf($listing))->toBe(1);

    $this->travelTo('2026-11-10 18:00:00');
    $view();
    expect(viewsOf($listing))->toBe(2);

    $this->actingAs(person('employer'))->postJson("/api/v1/job-listings/{$listing->id}/views")->assertOk();
    expect(viewsOf($listing))->toBe(2);

    $this->app['auth']->forgetGuards();
    $this->postJson("/api/v1/job-listings/{$listing->id}/views")->assertOk();
    $this->postJson('/api/v1/job-listings/'.JobListing::factory()->create(['status' => 'draft'])->id.'/views')->assertNotFound();
    expect(viewsOf($listing))->toBe(3);
});

test('counting a guest starts no session, and a signed-in visitor of the public page is not a guest', function () {
    $listing = JobListing::factory()->published()->create();
    $views = "/api/v1/job-listings/{$listing->id}/views";
    $cookie = config('session.cookie');
    $this->withHeader('Referer', 'http://localhost:3000/jobs/'.$listing->id);

    expect($this->postJson($views)->assertOk()->headers->getCookies())->toBe([])
        ->and(viewsOf($listing))->toBe(1);

    $user = person('jobseeker', ['password' => bcrypt('secret-pass')]);
    $session = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'secret-pass'])->assertOk()->getCookie($cookie, false);
    $this->app['auth']->forgetGuards();
    $this->withCredentials()->withUnencryptedCookie($cookie, $session->getValue())->postJson($views)->assertOk();
    expect(viewsOf($listing))->toBe(1);
});

test('the admin report adds up each Bangkok day and compares with the period before', function () {
    $employer = person('employer', ['created_at' => '2026-11-07 17:30:00']);
    $candidate = person('jobseeker', ['created_at' => '2026-11-08 16:59:00']);
    $listing = JobListing::factory()->published()->for($employer, 'employer')->create(['published_at' => '2026-11-08 10:00:00']);
    $application = JobApplication::factory()->for($listing)->for($candidate, 'applicant')
        ->create(['created_at' => '2026-11-08 12:00:00', 'status' => 'hired', 'status_changed_at' => '2026-11-09 17:00:00']);
    JobApplication::factory()->for($listing)->create(['created_at' => '2026-11-05 12:00:00']);
    DB::table('job_application_timeline_events')->where('job_application_id', $application->id)->delete();
    foreach (['application_submitted' => '2026-11-08 12:00:00', 'application_reviewing' => '2026-11-09 01:00:00', 'application_hired' => '2026-11-09 17:00:00'] as $type => $at) {
        DB::table('job_application_timeline_events')->insert(['job_application_id' => $application->id, 'type' => $type, 'occurred_at' => $at]);
    }
    DB::table('job_view_totals')->insert(['job_listing_id' => $listing->id, 'day' => '2026-11-09', 'views' => 8]);
    DB::table('activity_totals')->insert([['day' => '2026-11-09', 'role' => 'jobseeker', 'active_accounts' => 5], ['day' => '2026-11-10', 'role' => 'jobseeker', 'active_accounts' => 2]]);

    $report = $this->actingAs(person('admin', ['created_at' => '2020-01-01']))
        ->getJson('/api/v1/admin/activity?from=2026-11-08&to=2026-11-10')->assertOk()->json('data');

    expect(array_column($report['days'], 'day'))->toBe(['2026-11-08', '2026-11-09', '2026-11-10'])
        ->and($report['countedSince'])->toBe('2026-11-09')
        ->and(array_column(array_column($report['days'], 'employer'), 'signUps'))->toBe([1, 0, 0])
        ->and($report['days'][0]['jobseeker'])->toMatchArray(['signUps' => 1, 'applications' => 1, 'jobViews' => 0])
        ->and($report['days'][1]['jobseeker'])->toMatchArray(['active' => 5, 'jobViews' => 8])
        ->and($report['days'][0]['employer'])->toMatchArray(['publishedJobs' => 1, 'firstReplies' => 0])
        ->and($report['days'][1]['employer'])->toMatchArray(['firstReplies' => 1, 'hires' => 0])
        ->and($report['days'][2]['employer'])->toMatchArray(['firstReplies' => 0, 'hires' => 1])
        ->and($report['totals']['jobseeker'])->toMatchArray(['active' => 3.5, 'jobViews' => 8, 'applications' => 1])
        ->and($report['previous']['jobseeker'])->toMatchArray(['active' => null, 'jobViews' => null, 'applications' => 1]);
    $this->getJson('/api/v1/admin/activity?from=2026-11-10&to=2026-11-08')->assertUnprocessable();
    $this->getJson('/api/v1/admin/activity?from=2025-01-01&to=2026-11-08')->assertUnprocessable();
});

test('opening the activity of one account shows numbers only and is written to the audit log', function () {
    $listing = JobListing::factory()->published()->create(['title' => 'Secret interest']);
    $candidate = person('jobseeker');
    $this->actingAs($candidate)->putJson("/api/v1/jobseeker/recent/{$listing->id}")->assertOk();
    JobApplication::factory()->for($listing)->for($candidate, 'applicant')->create();
    $admin = person('admin');

    $this->actingAs($admin)->getJson("/api/v1/admin/users/{$candidate->id}/activity")->assertOk()->assertJsonPath('data', [
        'id' => $candidate->id, 'name' => $candidate->name, 'role' => 'jobseeker', 'lastActiveOn' => '2026-11-10', 'jobs' => null, 'applications' => 1,
    ])->assertDontSee('Secret interest');
    $this->getJson("/api/v1/admin/users/{$listing->employer_id}/activity")->assertOk()->assertJsonPath('data.jobs', 1)->assertJsonPath('data.applications', 1);
    $this->getJson("/api/v1/admin/users/{$admin->id}/activity")->assertNotFound();

    $this->assertDatabaseCount('admin_audit_entries', 2);
    $this->assertDatabaseHas('admin_audit_entries', ['actor_user_id' => $admin->id, 'target_user_id' => $candidate->id, 'action' => 'account_activity_viewed']);
    $this->getJson('/api/v1/admin/audit-entries?action=account_activity_viewed')->assertOk()->assertJsonCount(2, 'data.items');
});

test('employers see views and applications of their own jobs only', function () {
    $employer = person('employer');
    [$popular, $quiet, $unseen] = JobListing::factory()->published()->for($employer, 'employer')->count(3)->create()->all();
    $foreign = JobListing::factory()->published()->create();
    foreach ([[$popular, '2026-11-09', 30], [$popular, '2026-11-10', 10], [$quiet, '2026-11-10', 5], [$foreign, '2026-11-10', 99]] as [$listing, $day, $views]) {
        DB::table('job_view_totals')->insert(['job_listing_id' => $listing->id, 'day' => $day, 'views' => $views]);
    }
    JobApplication::factory()->for($popular)->count(3)->create(['created_at' => '2026-11-09 05:00:00']);
    // Sent before views were counted, so it must not raise the rate.
    JobApplication::factory()->for($popular)->create(['created_at' => '2026-11-08 05:00:00']);
    $url = '/api/v1/employer/workday/analytics/views?from=2026-11-01&to=2026-11-10';

    $data = $this->actingAs($employer)->getJson($url)->assertOk()->json('data');

    expect($data)->toMatchArray(['views' => 45, 'applications' => 3, 'rate' => 6.7, 'countedSince' => '2026-11-09', 'page' => 1, 'lastPage' => 1])
        ->and($data['items'])->toEqual([
            ['id' => $popular->id, 'title' => $popular->title, 'views' => 40, 'applications' => 3, 'rate' => 7.5],
            ['id' => $quiet->id, 'title' => $quiet->title, 'views' => 5, 'applications' => 0, 'rate' => 0],
        ]);
    $this->actingAs(person('jobseeker'))->getJson($url)->assertForbidden();
});

test('jobseekers see what became of their own recent applications', function () {
    $user = person('jobseeker');
    $answered = JobApplication::factory()->for($user, 'applicant')->create(['created_at' => '2026-11-05 18:00:00']);
    JobApplication::factory()->for($user, 'applicant')->create(['created_at' => '2026-11-06 18:00:00']);
    JobApplication::factory()->for($user, 'applicant')->create(['created_at' => '2026-08-20 18:00:00']);
    $other = JobApplication::factory()->create();
    foreach ([[$answered, 'employer', '2026-11-07 06:00:00'], [$answered, 'jobseeker', '2026-11-06 06:00:00'], [$other, 'employer', '2026-11-08 06:00:00']] as [$application, $role, $at]) {
        DB::table('application_messages')->insert(['job_application_id' => $application->id, 'author_id' => null, 'author_name' => 'A', 'author_role' => $role,
            'client_key' => fake()->uuid(), 'body' => 'Hello', 'created_at' => $at]);
    }

    $this->actingAs($user)->getJson('/api/v1/jobseeker/activity-summary?days=30')->assertOk()->assertJsonPath('data', [
        'days' => 30, 'savedJobs' => 0, 'applications' => 2, 'replied' => 1, 'daysToReply' => 1.5, 'interviews' => 0, 'offers' => 0, 'hires' => 0,
    ]);
    $this->getJson('/api/v1/jobseeker/activity-summary?days=90')->assertJsonPath('data.applications', 3);
    $this->getJson('/api/v1/jobseeker/activity-summary?days=7')->assertUnprocessable();
});
