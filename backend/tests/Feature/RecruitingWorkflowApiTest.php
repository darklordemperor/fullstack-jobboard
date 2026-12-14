<?php

use App\Domain\Interviews\Enums\InterviewStatus;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

test('candidate comparison rejects mixed listings and exposes only selected candidates', function () {
    $first = JobApplication::factory()->create();
    $other = JobApplication::factory()->for($first->jobListing)->create();
    $foreign = JobApplication::factory()->create();
    $path = "/api/v1/employer/job-listings/{$first->job_listing_id}/comparison?";
    Sanctum::actingAs($first->jobListing->employer);
    $this->getJson($path.http_build_query(['ids' => [$first->id, $other->id]]))->assertOk()->assertJsonPath('data.1.name', $other->applicant->name);
    $this->getJson($path.http_build_query(['ids' => [$first->id, $foreign->id]]))->assertNotFound();
    Sanctum::actingAs($foreign->jobListing->employer);
    $this->getJson($path.http_build_query(['ids' => [$first->id, $other->id]]))->assertNotFound();
});

test('message delivery follows eligible reassignment and duplicate submissions notify once', function () {
    $app = JobApplication::factory()->create();
    $owner = $app->jobListing->employer;
    $member = User::factory()->create(['role' => 'employer']);
    DB::table('recruiting_team_members')->insert(['owner_id' => $owner->id, 'member_id' => $member->id, 'invited_email' => $member->email, 'manage_listings' => false, 'manage_applications' => true, 'status' => 'active']);
    $app->forceFill(['assigned_recruiter_id' => $member->id])->save();
    Sanctum::actingAs($app->applicant);
    $path = "/api/v1/job-applications/{$app->id}/messages";
    $payload = ['body' => 'Question about the role', 'clientKey' => (string) Str::uuid()];
    $this->postJson($path, $payload)->assertCreated();
    $this->postJson($path, $payload)->assertCreated();
    expect($member->notifications()->count())->toBe(1)->and($member->notifications()->first()->data['url'])->toBe("/employer/messages/{$owner->id}/{$app->id}");
    DB::table('recruiting_team_members')->where('member_id', $member->id)->update(['manage_applications' => false]);
    $this->postJson($path, ['body' => 'Follow up', 'clientKey' => (string) Str::uuid()])->assertCreated();
    expect($owner->notifications()->count())->toBe(1);
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson('/api/v1/job-applications/inbox')->assertOk()->assertJsonCount(0, 'data.items');
});

test('private scorecards preserve rubric versions and historical reasons', function () {
    $app = JobApplication::factory()->create();
    $interview = Interview::factory()->for($app)->create(['status' => InterviewStatus::Completed]);
    $path = "/api/v1/employer/interviews/{$interview->id}/scorecard";
    Sanctum::actingAs($app->jobListing->employer);
    $this->postJson($path.'/rubric', ['criteria' => ['Communication']])->assertOk();
    $version = $this->getJson($path)->assertOk()->json('data.version');
    $this->postJson($path, ['version' => $version, 'answers' => [['score' => 4, 'reason' => 'Explained tradeoffs']]])->assertOk();
    $this->postJson($path.'/rubric', ['criteria' => ['Technical depth', 'Collaboration']])->assertOk();
    $this->getJson($path)->assertOk()->assertJsonPath('data.criteria.1', 'Collaboration')->assertJsonPath('data.cards.0.criteria.0', 'Communication')->assertJsonPath('data.cards.0.answers.0.score', 4);
    Sanctum::actingAs($app->applicant);
    $this->getJson($path)->assertForbidden();
});

test('offer approval is owner only, replay safe and initializes role owned tasks exactly once', function () {
    $app = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $owner = $app->jobListing->employer;
    $member = User::factory()->create(['role' => 'employer']);
    DB::table('recruiting_team_members')->insert(['owner_id' => $owner->id, 'member_id' => $member->id, 'invited_email' => $member->email, 'manage_listings' => false, 'manage_applications' => true, 'status' => 'active']);
    $workspace = ['X-Recruiting-Workspace' => (string) $owner->id];
    $path = "/api/v1/employer/applications/{$app->id}/approval";
    Sanctum::actingAs($member);
    $this->postJson($path, ['terms' => 'Engineering position'], $workspace)->assertOk();
    $review = $this->getJson($path, $workspace)->assertOk()->json('data.review.id');
    $this->postJson($path.'/'.$review, ['decision' => 'approve'], $workspace)->assertForbidden();
    $this->postJson("/api/v1/employer/applications/{$app->id}/offers", ['terms' => 'Engineering position'], $workspace)->assertForbidden();
    Sanctum::actingAs($app->applicant);
    $this->getJson($path)->assertForbidden();
    $this->getJson("/api/v1/job-applications/{$app->id}")->assertOk()->assertJsonPath('data.application.offer', null);
    Sanctum::actingAs($owner);
    $this->postJson($path.'/'.$review, ['decision' => 'approve'])->assertOk();
    $this->postJson($path.'/'.$review, ['decision' => 'approve'])->assertOk();
    $this->assertDatabaseCount('job_offers', 1);
    $key = $this->getJson("/api/v1/job-applications/{$app->id}")->json('data.application.offer.id');
    $check = "/api/v1/job-applications/{$app->id}/onboarding";
    Sanctum::actingAs($app->applicant);
    foreach ([1, 2] as $attempt) {
        $this->patchJson("/api/v1/jobseeker/applications/{$app->id}/offers/{$key}", ['decision' => 'accept'])->assertOk();
    }
    $tasks = $this->getJson($check)->assertOk()->assertJsonCount(2, 'data')->json('data');
    $this->postJson($check.'/'.$tasks[0]['id'])->assertForbidden();
    $this->postJson($check.'/'.$tasks[1]['id'])->assertOk();
    $this->getJson($check)->assertOk()->assertJsonPath('data.0.completedAt', null);
});

test('stage report separates completed time and current waiting age', function () {
    $this->travelTo(now()->utc()->startOfDay());
    $app = JobApplication::factory()->status(JobApplicationStatus::Reviewing)->create(['status_changed_at' => now()->subHours(5)]);
    DB::table('job_application_timeline_events')->where('job_application_id', $app->id)->delete();
    foreach (['submitted' => 9, 'reviewing' => 5] as $stage => $hours) {
        DB::table('job_application_timeline_events')->insert(['job_application_id' => $app->id, 'type' => 'application_'.$stage, 'occurred_at' => now()->subHours($hours)]);
    }
    Sanctum::actingAs($app->jobListing->employer);
    $this->putJson('/api/v1/employer/workday/stage-limits', ['submitted' => 1, 'reviewing' => 1, 'shortlisted' => 1])->assertOk();
    $this->getJson('/api/v1/employer/job-listings/stage-durations?stage=reviewing')->assertOk()
        ->assertJsonPath('data.stages.0.averageHours', 4)->assertJsonPath('data.stages.0.compliance', 100)->assertJsonPath('data.stages.0.medianHours', 4)->assertJsonPath('data.stages.1.waitingMedianHours', 5)->assertJsonPath('data.stages.1.waiting', 1)->assertJsonPath('data.applications.0.id', $app->id);
});

test('onboarding templates are owner scoped and accepted offers keep their task snapshot', function () {
    $this->travelTo(Carbon::parse('2026-12-09 20:00:00', 'UTC'));
    $first = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $owner = $first->jobListing->employer;
    $second = JobApplication::factory()->status(JobApplicationStatus::Shortlisted)->create();
    $second->jobListing->update(['employer_id' => $owner->id]);
    $template = '/api/v1/employer/onboarding-template';
    $tasks = [
        ['title' => 'Send equipment', 'responsible' => 'employer', 'daysAfterAcceptance' => 0],
        ['title' => 'Book orientation', 'responsible' => 'employer', 'daysAfterAcceptance' => 1],
        ['title' => 'Confirm address', 'responsible' => 'jobseeker', 'daysAfterAcceptance' => 5],
    ];

    $accept = function (JobApplication $application) use ($owner): array {
        Sanctum::actingAs($owner);
        $offer = $this->postJson("/api/v1/employer/applications/{$application->id}/offers", ['terms' => 'Employment terms'])
            ->assertCreated()->json('data.offer.id');
        Sanctum::actingAs($application->applicant);
        $this->patchJson("/api/v1/jobseeker/applications/{$application->id}/offers/{$offer}", ['decision' => 'accept'])->assertOk();

        return $this->getJson("/api/v1/job-applications/{$application->id}/onboarding")->assertOk()->json('data');
    };

    $this->getJson($template)->assertUnauthorized();
    Sanctum::actingAs($owner);
    $this->getJson($template)->assertOk()->assertJsonCount(2, 'data.tasks');
    $this->putJson($template, ['tasks' => []])->assertUnprocessable();
    $this->putJson($template, ['tasks' => $tasks])->assertOk()->assertJsonPath('data.tasks', $tasks);
    $snapshot = $accept($first);
    expect(array_column($snapshot, 'title'))->toBe(array_column($tasks, 'title'))
        ->and(array_column($snapshot, 'dueOn'))->toBe(['2026-12-10', '2026-12-11', '2026-12-15']);

    $this->putJson($template, ['tasks' => $tasks])->assertForbidden();
    $other = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($other);
    $this->getJson($template)->assertOk()->assertJsonPath('data.tasks.0.title', 'Send first-day arrangements');
    $this->putJson($template, ['tasks' => $tasks], ['X-Recruiting-Workspace' => (string) $owner->id])->assertForbidden();

    Sanctum::actingAs($owner);
    $this->putJson($template, ['tasks' => [$tasks[2]]])->assertOk();
    expect(array_column($accept($second), 'title'))->toBe(['Confirm address']);
    Sanctum::actingAs($first->applicant);
    $this->getJson("/api/v1/job-applications/{$first->id}/onboarding")->assertOk()->assertJsonPath('data', $snapshot);
});

test('employer appeals are scoped to a decision and admin resolution is audited once', function () {
    $app = JobApplication::factory()->create();
    $admin = User::factory()->create(['role' => 'admin']);
    $report = DB::table('job_listing_reports')->insertGetId(['job_listing_id' => $app->job_listing_id, 'category' => 'other', 'details' => 'Details', 'reported_title' => 'Job', 'reported_description' => 'Description', 'created_at' => now(), 'reviewed_at' => now()]);
    $decision = DB::table('job_listing_review_actions')->insertGetId(['job_listing_report_id' => $report, 'admin_id' => $admin->id, 'admin_name' => $admin->name, 'action' => 'hide', 'reason' => 'Private rationale', 'employer_feedback' => 'Please clarify the contract', 'created_at' => now()]);
    $employerPath = '/api/v1/employer/job-listings/appeals';
    $adminPath = '/api/v1/admin/moderation-appeals';
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->postJson($employerPath.'/'.$decision, ['statement' => 'Other company'])->assertConflict();
    Sanctum::actingAs($app->jobListing->employer);
    $this->getJson($employerPath)->assertOk()->assertJsonPath('data.items.0.feedback', 'Please clarify the contract')->assertDontSee('Private rationale');
    $this->postJson($employerPath.'/'.$decision, ['statement' => 'The location is now specified'])->assertOk();
    $this->postJson($employerPath.'/'.$decision, ['statement' => 'Different appeal'])->assertConflict();
    Sanctum::actingAs($admin);
    $this->getJson($adminPath)->assertOk()->assertJsonCount(1, 'data.items');
    foreach ([1, 2] as $attempt) {
        $this->postJson($adminPath.'/'.$decision, ['outcome' => 'reopen', 'reason' => 'Review amended listing'])->assertOk();
    }
    $this->getJson($adminPath)->assertOk()->assertJsonCount(0, 'data.items');
    $this->assertDatabaseHas('job_listing_reports', ['id' => $report, 'reviewed_at' => null]);
    expect(DB::table('admin_audit_entries')->where('action', 'appeal_resolved')->count())->toBe(1);
});

test('rubric templates are workspace private and only current scores count after edits', function () {
    $a = JobApplication::factory()->create();
    $i = Interview::factory()->for($a)->create(['status' => InterviewStatus::Completed]);
    $path = "/api/v1/employer/interviews/{$i->id}/scorecard";
    Sanctum::actingAs($a->jobListing->employer);
    $this->postJson($path.'/rubric', ['criteria' => ['Clarity', 'Accuracy']])->assertOk();
    $v = $this->getJson($path)->assertJsonPath('data.templates.0.criteria.0', 'Clarity')->json('data.version');
    foreach ([2, 2, 4] as $score) {
        $this->postJson($path, ['version' => $v, 'answers' => [['score' => $score, 'reason' => 'Explanation'], ['score' => 5, 'reason' => 'Correct']]])->assertOk();
    }
    $this->getJson($path)->assertJsonPath('data.average', 4.5)->assertJsonCount(1, 'data.cards.0.revisions')->assertJsonPath('data.cards.0.revisions.0.answers.0.score', 2);
    $this->postJson($path.'/rubric', ['criteria' => ['Teamwork']])->assertOk();
    $this->getJson($path)->assertJsonPath('data.average', null);
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($path)->assertNotFound();
});
