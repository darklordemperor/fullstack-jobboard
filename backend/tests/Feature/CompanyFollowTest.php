<?php

use App\Infrastructure\Persistence\Eloquent\ClosedAccount;
use App\Infrastructure\Queue\NotifyCompanyFollowers;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\FollowedCompanyJob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->travelTo('2026-12-26 03:00:00');
    Notification::fake();
    $this->employer = User::factory()->create(['role' => 'employer']);
    DB::table('company_profiles')->insert(['employer_id' => $this->employer->id, 'name' => 'Siam Foods', 'description' => 'Food.']);
    $this->jobseeker = User::factory()->create(['role' => 'jobseeker', 'email_deadlines' => true]);
    $this->follow = fn (?User $user = null) => $this->actingAs($user ?? $this->jobseeker)->putJson("/api/v1/jobseeker/followed-companies/{$this->employer->id}");
    $this->publish = function (array $values = []): JobListing {
        $job = JobListing::factory()->for($this->employer, 'employer')->create(['title' => 'Baker', ...$values]);
        $this->actingAs($this->employer)->postJson("/api/v1/employer/job-listings/{$job->id}/publish")->assertOk();

        return $job;
    };
});

it('follows a company once and lists it until it is unfollowed', function (): void {
    ($this->follow)()->assertOk();
    ($this->follow)()->assertOk()->assertJsonPath('data.companies', [['id' => $this->employer->id, 'name' => 'Siam Foods']]);
    expect(DB::table('company_follows')->count())->toBe(1);
    $this->getJson('/api/v1/jobseeker/followed-companies')->assertOk()->assertJsonCount(1, 'data.companies');
    $this->deleteJson("/api/v1/jobseeker/followed-companies/{$this->employer->id}")->assertOk()->assertJsonCount(0, 'data.companies');
});

it('is for jobseekers and companies with a public page only', function (): void {
    ($this->follow)($this->employer)->assertForbidden();
    $this->employer->forceFill(['suspended_at' => now()])->save();
    ($this->follow)()->assertNotFound();
    $this->app['auth']->forgetGuards();
    $this->getJson('/api/v1/jobseeker/followed-companies')->assertUnauthorized();
});

it('tells followers about a new job, at most once per company and day', function (): void {
    ($this->follow)()->assertOk();
    $stranger = User::factory()->create(['role' => 'jobseeker']);
    $job = ($this->publish)();
    ($this->publish)(['title' => 'Cook']);

    Notification::assertNothingSentTo($stranger);
    Notification::assertSentToTimes($this->jobseeker, FollowedCompanyJob::class, 1);
    $content = Notification::sent($this->jobseeker, FollowedCompanyJob::class)->first()->toArray($this->jobseeker);
    expect($content)->toBe(['type' => 'followed_company_job', 'title' => 'New job at Siam Foods', 'message' => 'Baker', 'url' => "/jobs/companies/{$this->employer->id}"]);

    // Publishing the same job again is not news, and a repeated queue job tells nobody twice.
    $this->travel(1)->days();
    $this->actingAs($this->employer)->postJson("/api/v1/employer/job-listings/{$job->id}/publish")->assertOk();
    Notification::assertSentToTimes($this->jobseeker, FollowedCompanyJob::class, 1);
    ($this->publish)(['title' => 'Driver']);
    new NotifyCompanyFollowers($job->id)->handle();
    Notification::assertSentToTimes($this->jobseeker, FollowedCompanyJob::class, 2);
});

it('drops a waiting message after unfollowing or closing the job', function (): void {
    ($this->follow)()->assertOk();
    $job = ($this->publish)();
    $notice = Notification::sent($this->jobseeker, FollowedCompanyJob::class)->first();
    expect($notice->shouldSend($this->jobseeker, 'mail'))->toBeTrue();
    $job->update(['status' => 'closed']);
    expect($notice->shouldSend($this->jobseeker, 'mail'))->toBeFalse();
    $job->update(['status' => 'published']);
    $this->actingAs($this->jobseeker)->deleteJson("/api/v1/jobseeker/followed-companies/{$this->employer->id}")->assertOk();
    expect($notice->shouldSend($this->jobseeker, 'mail'))->toBeFalse();
});

it('is part of the data export and goes away with either account', function (): void {
    ($this->follow)()->assertOk();
    $export = json_decode($this->get('/api/v1/jobseeker/account-export')->assertOk()->streamedContent(), true);
    expect($export['organizer']['followedCompanies'][0]['employer_id'])->toBe($this->employer->id);

    ClosedAccount::erase($this->employer);
    expect(DB::table('company_follows')->count())->toBe(0);
});
