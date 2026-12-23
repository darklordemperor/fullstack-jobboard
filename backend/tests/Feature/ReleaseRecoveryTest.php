<?php

use App\Domain\Admin\Enums\MonitoredScheduledTask;
use App\Domain\JobListings\Entities\CompanyProfile;
use App\Domain\JobListings\ValueObjects\CompanyLogo;
use App\Infrastructure\Persistence\Eloquent\EloquentAdminDashboardRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentCompanyProfileRepository;
use App\Infrastructure\Persistence\Eloquent\EloquentOfferApprovals;
use App\Infrastructure\Persistence\Eloquent\EloquentOperationsRepository;
use App\Infrastructure\Persistence\Eloquent\ScheduledReassignments;
use App\Models\JobApplication;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

it('retains failed retry IDs once and prunes only older digest runs', function () {
    $ops = app(EloquentOperationsRepository::class);
    $actor = User::factory()->create(['role' => 'admin']);
    $now = now()->toImmutable();
    $source = $ops->start(MonitoredScheduledTask::SavedSearchDigest, $now->subDay());
    $ops->finish($source, $now, 1, 2, [4, 7]);
    $retry = $ops->requestDigestRetry($source, $actor->id, $actor->name, $now)['id'];
    $ops->failDigestRetry($retry, $now);
    $ops->failDigestRetry($retry, $now->addDay());
    $this->assertDatabaseHas('scheduled_task_runs', ['id' => $retry, 'failed' => 2, 'completed_at' => $now]);
    expect(json_decode(Illuminate\Support\Facades\DB::table('scheduled_task_runs')->where('id', $retry)->value('digest_search_ids'), true))->toBe([4, 7]);
    $ops->pruneBefore($now);
    $this->assertDatabaseMissing('scheduled_task_runs', ['id' => $source]);
    $this->assertDatabaseHas('scheduled_task_runs', ['id' => $retry]);
});

it('rejects a second offer while preserving the pending terms', function () {
    $offers = app(EloquentOfferApprovals::class);
    $a = JobApplication::factory()->create(['status' => 'submitted']);
    $draft = fn (string $terms) => $offers->draft($a->id, $a->jobListing->employer_id, $terms, null);
    expect(fn () => $draft('One'))->toThrow(DomainException::class);
    $a->update(['status' => 'shortlisted']);
    $draft('One');
    $draft('One');
    expect(fn () => $draft('Two'))->toThrow(DomainException::class);
    $this->assertDatabaseCount('offer_approvals', 1);
    $id = $offers->latest($a->id)['id'];
    $offers->resolve($a->id, $id, false, 'Revise', fn () => false);
    expect(fn () => $offers->resolve($a->id, $id, true, null, fn () => false))->toThrow(DomainException::class);
    expect($offers->latest($a->id)['status'])->toBe('returned');
});

it('cleans up a new logo if its company disappears before save', function () {
    $disk = Storage::fake('local');
    $repo = app(EloquentCompanyProfileRepository::class);
    $profile = new CompanyProfile(99999, 'Test', 'Description', null);
    expect(fn () => $repo->save($profile, new CompanyLogo('logo', 'image/png'), false))->toThrow(QueryException::class);
    expect($disk->allFiles())->toBeEmpty();
});

it('counts only active administrators', function () {
    User::factory()->create(['role' => 'admin']);
    User::factory()->create(['role' => 'admin', 'suspended_at' => now()]);
    User::factory()->create(['role' => 'employer']);
    expect(app(EloquentAdminDashboardRepository::class)->countActiveAdmins())->toBe(1);
});

it('prevents status changes on final applications and unknown withdrawals', function () {
    $a = JobApplication::factory()->create(['status' => 'hired']);
    $url = '/api/v1/employer/applications/';
    Sanctum::actingAs($a->jobListing->employer);
    $this->patchJson($url.'99999/status', ['status' => 'reviewing'])->assertNotFound();
    $this->patchJson($url.$a->id.'/status', ['status' => 'reviewing'])->assertUnprocessable();
    $withdraw = '/api/v1/jobseeker/applications/99999/withdraw';
    $this->patchJson($withdraw)->assertForbidden();
    Sanctum::actingAs($a->applicant);
    $this->patchJson($withdraw)->assertNotFound();
});

it('reports offer conflicts without creating a replacement', function () {
    $a = JobApplication::factory()->create(['status' => 'submitted']);
    Sanctum::actingAs($a->jobListing->employer);
    $url = "/api/v1/employer/applications/{$a->id}/approval";
    $this->postJson($url, ['terms' => 'Full time employment'])->assertConflict();
    $this->postJson($url.'/9999', ['decision' => 'approve'])->assertConflict();
    $this->assertDatabaseCount('offer_approvals', 0);
});

it('isolates expired and malformed plans from a valid scheduled run', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    $today = now('Asia/Bangkok');
    foreach ([[$today->copy()->subDay(), '[]'], [$today, 'null'], [$today, '[]']] as [$date,$excluded]) {
        DB::table('reassignment_plans')->insert(['owner_id' => $owner->id, 'forecast_date' => $date->toDateString(), 'due_at' => now('UTC')->subHour(), 'moves' => '[]', 'excluded' => $excluded]);
    }
    app(ScheduledReassignments::class)->run();
    expect(DB::table('reassignment_plans')->orderBy('id')->pluck('status')->all())->toBe(['expired', 'failed', 'completed']);
});
