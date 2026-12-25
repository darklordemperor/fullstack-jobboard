<?php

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
