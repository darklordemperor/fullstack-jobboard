<?php

use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

const EMPLOYER_CLOSURE = '/api/v1/employer/account-closure';
const CLOSE_CONFIRMED = ['password' => 'password', 'confirmed' => true];

function joinTeam(User $owner, User $member): void
{
    DB::table('recruiting_team_members')->insert([
        'owner_id' => $owner->id, 'member_id' => $member->id, 'invited_email' => $member->email, 'status' => 'active',
        'manage_listings' => true, 'manage_applications' => true, 'created_at' => now(), 'updated_at' => now(),
    ]);
}

test('an employer cannot leave applicants or new hires without an answer', function (JobApplicationStatus $status, string $count) {
    $application = JobApplication::factory()->status($status)->create();
    if ($status === JobApplicationStatus::Hired) {
        DB::table('onboarding_tasks')->insert(['job_application_id' => $application->id, 'offer_key' => Str::random(32), 'responsible' => 'employer', 'title' => 'Sign contract', 'due_on' => today(), 'position' => 1]);
    }
    Sanctum::actingAs($application->jobListing->employer);

    $this->getJson(EMPLOYER_CLOSURE)->assertOk()->assertJsonPath("data.{$count}", 1)->assertJsonPath('data.publishedListings', 1);
    $this->postJson(EMPLOYER_CLOSURE, CLOSE_CONFIRMED)->assertConflict();

    expect($application->jobListing->employer->refresh()->closed_at)->toBeNull();
})->with([
    'open application' => [JobApplicationStatus::Reviewing, 'openApplications'],
    'unfinished onboarding' => [JobApplicationStatus::Hired, 'incompleteOnboarding'],
]);

test('closing needs the current password, a confirmation and an employer account', function () {
    $employer = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($employer);
    $this->postJson(EMPLOYER_CLOSURE, ['password' => 'wrong', 'confirmed' => true])->assertUnprocessable();
    $this->postJson(EMPLOYER_CLOSURE, ['password' => 'password', 'confirmed' => false])->assertUnprocessable();
    expect($employer->refresh()->closed_at)->toBeNull();

    foreach (['jobseeker', 'admin'] as $role) {
        Sanctum::actingAs(User::factory()->create(['role' => $role]));
        $this->getJson(EMPLOYER_CLOSURE)->assertForbidden();
        $this->postJson(EMPLOYER_CLOSURE, CLOSE_CONFIRMED)->assertForbidden();
    }
});

test('closing ends the jobs, team and personal details but keeps the history of applicants', function () {
    $disk = Storage::fake('local');
    $employer = User::factory()->create(['role' => 'employer', 'name' => 'Private Person']);
    $email = $employer->email;
    $employer->createToken('phone');
    $listing = JobListing::factory()->published()->for($employer, 'employer')->create();
    $draft = JobListing::factory()->for($employer, 'employer')->create(['status' => 'draft']);
    $application = JobApplication::factory()->for($listing, 'jobListing')->status(JobApplicationStatus::Rejected)->withResume()->create();
    $interview = Interview::factory()->for($application)->create();
    $member = User::factory()->create(['role' => 'employer']);
    joinTeam($employer, $member);
    $disk->put('company-logos/logo.png', 'logo');
    DB::table('company_profiles')->insert(['employer_id' => $employer->id, 'name' => 'Northwind', 'description' => 'About', 'website' => null, 'logo_path' => 'company-logos/logo.png']);
    DB::table('application_messages')->insert(['job_application_id' => $application->id, 'author_id' => $employer->id, 'author_name' => 'Private Person', 'author_role' => 'employer', 'client_key' => Str::uuid(), 'body' => 'Thank you for applying.', 'created_at' => now()]);
    DB::table('recruiter_notes')->insert(['job_application_id' => $application->id, 'author_id' => $member->id, 'author_name' => $member->name, 'body' => 'Private opinion', 'created_at' => now()]);
    DB::table('interview_feedback')->insert(['interview_id' => $interview->id, 'author_id' => $member->id, 'author_name' => $member->name, 'score' => 3, 'body' => 'Private opinion', 'created_at' => now()]);
    DB::table('two_factor_credentials')->insert(['user_id' => $employer->id, 'secret' => 'x', 'recovery_codes' => '[]', 'created_at' => now(), 'updated_at' => now()]);
    Sanctum::actingAs($employer);

    $this->getJson(EMPLOYER_CLOSURE)->assertOk()->assertJsonPath('data.teamMembers', 1);
    $this->postJson(EMPLOYER_CLOSURE, CLOSE_CONFIRMED)->assertOk();

    $employer->refresh();
    expect($employer->closed_at)->not->toBeNull()
        ->and($employer->name)->toBe('Northwind')
        ->and($employer->email)->toEndWith('@closed.invalid')
        ->and($listing->refresh()->status->value)->toBe('closed');
    $this->assertModelMissing($draft);
    foreach (['personal_access_tokens', 'two_factor_credentials', 'recruiting_team_members', 'company_profiles', 'recruiter_notes', 'interview_feedback'] as $table) {
        $this->assertDatabaseEmpty($table);
    }
    $this->assertDatabaseHas('application_messages', ['author_name' => 'Northwind', 'body' => 'Thank you for applying.']);
    $this->assertDatabaseHas('job_applications', ['id' => $application->id, 'status' => 'rejected', 'resume_path' => $application->resume_path]);

    $this->artisan('accounts:purge-resumes')->assertSuccessful();
    $disk->assertMissing('company-logos/logo.png');

    Sanctum::actingAs($application->applicant);
    $this->getJson('/api/v1/jobseeker/applications')->assertOk()->assertJsonPath('data.items.0.id', $application->id);
    $this->getJson("/api/v1/job-listings/{$listing->id}")->assertNotFound();
    $this->getJson("/api/v1/companies/{$employer->id}")->assertNotFound();
    Sanctum::actingAs($member);
    $this->getJson('/api/v1/employer/job-listings', ['X-Recruiting-Workspace' => (string) $employer->id])->assertForbidden();
    // The address is free again.
    expect(User::query()->where('email', $email)->exists())->toBeFalse();
});

test('closing hands back work in another team and leaves the rest of that team alone', function () {
    $application = JobApplication::factory()->status(JobApplicationStatus::Reviewing)->create();
    $owner = $application->jobListing->employer;
    $leaving = User::factory()->create(['role' => 'employer', 'name' => 'Private Person']);
    $staying = User::factory()->create(['role' => 'employer']);
    joinTeam($owner, $leaving);
    joinTeam($owner, $staying);
    $application->forceFill(['assigned_recruiter_id' => $leaving->id])->save();
    DB::table('recruiter_notes')->insert(['job_application_id' => $application->id, 'author_id' => $leaving->id, 'author_name' => 'Private Person', 'body' => 'Good portfolio', 'created_at' => now()]);
    Sanctum::actingAs($leaving);

    $this->getJson(EMPLOYER_CLOSURE)->assertOk()->assertJsonPath('data.assignedElsewhere', 1)->assertJsonPath('data.openApplications', 0);
    $this->postJson(EMPLOYER_CLOSURE, CLOSE_CONFIRMED)->assertOk();

    expect($application->refresh()->assigned_recruiter_id)->toBeNull()
        ->and($application->status)->toBe(JobApplicationStatus::Reviewing)
        ->and($application->jobListing->status->value)->toBe('published')
        ->and(DB::table('recruiting_team_members')->pluck('member_id')->all())->toBe([$staying->id])
        ->and($owner->refresh()->closed_at)->toBeNull();
    $this->assertDatabaseHas('application_assignments', ['application_id' => $application->id, 'from_id' => $leaving->id, 'to_id' => null]);
    $this->assertDatabaseHas('recruiter_notes', ['author_name' => 'Closed account', 'body' => 'Good portfolio']);
});

test('closing adds to monthly totals that hold no link to the employer', function () {
    $this->travelTo('2026-12-25 12:00:00');
    $close = function (?string $reason, array $scores): void {
        $application = JobApplication::factory()->status(JobApplicationStatus::Rejected)->create();
        $employer = $application->jobListing->employer;
        JobListing::factory()->for($employer, 'employer')->create(['status' => 'draft']);
        joinTeam($employer, User::factory()->create(['role' => 'employer']));
        DB::table('recruiting_message_templates')->insert(['owner_id' => $employer->id, 'name' => 'Thanks', 'body' => 'Hello']);
        DB::table('talent_memberships')->insert(['candidate_id' => $application->applicant_id, 'owner_id' => $employer->id, 'application_id' => $application->id, 'expires_at' => now()->addDay()]);
        $interview = Interview::factory()->for($application)->create();
        foreach ($scores as $score) {
            DB::table('interview_feedback')->insert(['interview_id' => $interview->id, 'author_id' => $employer->id, 'author_name' => 'Private Person', 'score' => $score, 'body' => 'Private opinion', 'created_at' => now()]);
        }
        Sanctum::actingAs($employer);
        $this->postJson(EMPLOYER_CLOSURE, [...CLOSE_CONFIRMED, 'reason' => $reason])->assertOk();
    };
    $close('few_applicants', [2, 5]);
    $close('few_applicants', [4]);
    $close(null, []);

    expect(Schema::getColumnListing('employer_closure_totals'))
        ->toBe(['month', 'reason', 'accounts', 'team_members', 'score_count', 'score_sum', 'talent_pool', 'templates', 'draft_listings']);
    Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    $this->getJson('/api/v1/admin/dashboard')->assertOk()
        ->assertJsonPath('data.employerClosures', ['total' => 3, 'months' => [[
            'month' => '2026-12', 'accounts' => 3, 'reasons' => ['few_applicants' => 2, 'unspecified' => 1], 'teamMembers' => 3,
            'feedbackCount' => 3, 'averageScore' => 3.7, 'talentPool' => 3, 'templates' => 3, 'draftListings' => 3,
        ]]])
        // Only the three team members are still open employer accounts.
        ->assertJsonPath('data.stats.totalEmployers.value', 3);
});

test('a refused closure or an unknown reason adds nothing to the totals', function () {
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->postJson(EMPLOYER_CLOSURE, ['password' => 'wrong', 'confirmed' => true, 'reason' => 'other'])->assertUnprocessable();
    foreach (['unspecified', 'my own words'] as $reason) {
        $this->postJson(EMPLOYER_CLOSURE, [...CLOSE_CONFIRMED, 'reason' => $reason])->assertJsonValidationErrors('reason');
    }
    $this->assertDatabaseEmpty('employer_closure_totals');
});
