<?php

use App\Infrastructure\Storage\ClamAvScanner;
use App\Models\Interview;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

function workflowPdf(): UploadedFile
{
    return UploadedFile::fake()->createWithContent('candidate.pdf', "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n");
}

test('saved search replacement keeps delivery history and ownership', function (): void {
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($candidate);
    $base = '/api/v1/jobseeker/saved-searches';
    $saved = $this->postJson($base, ['name' => 'Before', 'filters' => ['keyword' => 'Old'], 'digestEnabled' => true])
        ->assertCreated()->json('data.id');
    $delivery = ['saved_job_search_id' => $saved, 'job_listing_id' => JobListing::factory()->create()->id, 'notification_id' => (string) Str::uuid()];
    DB::table('saved_job_search_deliveries')->insert($delivery);
    $new = ['name' => 'After', 'filters' => ['location' => 'Bangkok', 'salaryFloor' => 12000]];
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->putJson("$base/$saved", $new)->assertNotFound();
    Sanctum::actingAs($candidate);
    $this->putJson("$base/$saved", $new)->assertOk()->assertJsonPath('data.id', $saved)
        ->assertJsonPath('data.name', 'After')->assertJsonPath('data.filters.location', 'Bangkok')->assertJsonPath('data.digestEnabled', true);
    $this->assertDatabaseHas('saved_job_search_deliveries', $delivery);
});

test('workday shows overdue applicants scoped to the hiring workspace', function (): void {
    $owner = User::factory()->create(['role' => 'employer']);
    $listing = JobListing::factory()->for($owner, 'employer')->create();
    $due = JobApplication::factory()->for($listing)->create(['status' => 'reviewing', 'status_changed_at' => now()->subDays(4), 'assigned_recruiter_id' => $owner->id]);
    JobApplication::factory()->for($listing)->create(['status' => 'shortlisted', 'status_changed_at' => now()]);
    JobApplication::factory()->create(['status' => 'reviewing', 'status_changed_at' => now()->subWeek()]);
    Sanctum::actingAs($owner);
    $this->putJson('/api/v1/employer/workday/stage-limits', ['submitted' => 2, 'reviewing' => 3, 'shortlisted' => 7])->assertOk();
    $this->getJson('/api/v1/employer/workday')->assertOk()->assertJsonCount(1, 'data.overdue')
        ->assertJsonPath('data.overdue.0.applicationId', $due->id)->assertJsonPath('data.overdue.0.recruiter', $owner->name)
        ->assertJsonPath('data.overdue.0.overdueDays', 1)->assertJsonPath('data.overduePagination.total', 1);
    $this->getJson("/api/v1/employer/workday?listing={$listing->id}&stage=reviewing&recruiter={$owner->id}")
        ->assertOk()->assertJsonPath('data.overdue.0.applicationId', $due->id);
    $this->getJson('/api/v1/employer/workday?recruiter=0')->assertOk()->assertJsonPath('data.overduePagination.total', 0);
    JobApplication::factory()->count(21)->for($listing)->create(['status' => 'reviewing', 'status_changed_at' => now()->subDays(5)]);
    $this->getJson('/api/v1/employer/workday?stage=reviewing&recruiter=0&overduePage=2')->assertOk()
        ->assertJsonPath('data.overduePagination.total', 21)->assertJsonPath('data.overduePagination.lastPage', 2)
        ->assertJsonCount(1, 'data.overdue');
});

test('an operations retry processes a single failed maintenance item', function (): void {
    Storage::fake('local');
    $command = 'accounts:purge-resumes';
    $target = DB::table('candidate_resume_purges')->insertGetId(['path' => 'resumes/target.pdf']);
    $other = DB::table('candidate_resume_purges')->insertGetId(['path' => 'resumes/other.pdf']);
    $failure = DB::table('maintenance_failures')->insertGetId(['command' => $command, 'item_id' => $target, 'failed_at' => now()]);
    Storage::disk('local')->put('resumes/target.pdf', 'target');
    Storage::disk('local')->put('resumes/other.pdf', 'other');
    Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    $this->getJson('/api/v1/admin/operations')->assertOk()->assertJsonPath('data.maintenance.pendingPurges', 2);
    $endpoint = "/api/v1/admin/operations/maintenance/$failure/retry";
    $this->postJson($endpoint)->assertOk()->assertJsonPath('data.processed', 1);
    $this->postJson($endpoint)->assertNotFound();
    Storage::disk('local')->assertMissing('resumes/target.pdf');
    Storage::disk('local')->assertExists('resumes/other.pdf');
    $this->assertDatabaseHas('candidate_resume_purges', ['id' => $other]);
});

test('working hours, time off and buffer constrain the published interview options', function (): void {
    $this->travelTo(now('Asia/Bangkok')->setDate(2027, 1, 4)->setTime(8, 0));
    $application = JobApplication::factory()->create(['status' => 'shortlisted']);
    $owner = $application->jobListing->employer;
    $another = JobApplication::factory()->for($application->jobListing)->create();
    Interview::factory()->for($another)->create(['scheduled_at' => now('Asia/Bangkok')->setTime(11, 0)->utc(), 'duration_minutes' => 30]);
    Sanctum::actingAs($owner);
    $this->putJson('/api/v1/employer/workday/availability', [
        'weekdays' => [1, 2, 3, 4, 5], 'opensAt' => '09:00', 'closesAt' => '17:00', 'timezone' => 'Asia/Bangkok',
        'bufferMinutes' => 20, 'daysOff' => ['2027-01-05'],
    ])->assertOk();
    $endpoint = "/api/v1/job-applications/{$application->id}/times";
    foreach (['2027-01-04T08:30:00+07:00', '2027-01-04T11:40:00+07:00', '2027-01-05T13:00:00+07:00'] as $time) {
        $this->postJson($endpoint, ['times' => [$time], 'minutes' => 30, 'location' => 'Video'])->assertConflict();
    }
    $this->postJson($endpoint, ['times' => ['2027-01-04T13:00:00+07:00'], 'minutes' => 30, 'location' => 'Video'])
        ->assertOk()->assertJsonCount(1, 'data');
});

test('moderation queue restricts assignments to admins and filters work by deadline and priority', function (): void {
    $admin = User::factory()->create(['role' => 'admin']);
    $candidate = User::factory()->create(['role' => 'jobseeker']);
    $listing = JobListing::factory()->published()->create();
    $endpoint = '/api/v1/admin/moderation-triage';
    Sanctum::actingAs($candidate);
    $report = $this->postJson("/api/v1/job-listings/{$listing->id}/reports", ['category' => 'misleading', 'details' => 'Pay details conflict.'])
        ->assertCreated()->json('data.id');
    $this->getJson($endpoint)->assertForbidden();
    Sanctum::actingAs($admin);
    $this->getJson("$endpoint?assignment=unassigned")->assertOk()->assertJsonPath('data.items.0.id', $report);
    $payload = ['reviewerId' => $admin->id, 'priority' => 'urgent', 'dueOn' => now('Asia/Bangkok')->subDay()->toDateString()];
    $this->putJson("$endpoint/report/$report", $payload)->assertOk();
    $this->putJson("$endpoint/report/$report", array_replace($payload, ['reviewerId' => $candidate->id]))->assertJsonValidationErrors('reviewerId');
    $this->getJson("$endpoint?kind=report&assignment=mine&overdue=1&priority=urgent")
        ->assertOk()->assertJsonPath('data.items.0.reviewerId', $admin->id)->assertJsonPath('data.items.0.priority', 'urgent');
    $this->getJson("$endpoint?kind=appeal")->assertOk()->assertJsonCount(0, 'data.items');
    $this->putJson("$endpoint/report/$report", $payload)->assertOk();
    $this->getJson("$endpoint/report/$report/history")->assertOk()->assertJsonCount(1, 'data.items')
        ->assertJsonPath('data.items.0.actorName', $admin->name)
        ->assertJsonPath('data.items.0.previous.priority', 'normal')
        ->assertJsonPath('data.items.0.next.reviewer_name', $admin->name);
    Sanctum::actingAs($candidate);
    $this->getJson("$endpoint/report/$report/history")->assertForbidden();
    Sanctum::actingAs($admin);

    $this->postJson("/api/v1/admin/job-listing-reports/$report/decisions", ['action' => 'hide', 'reason' => 'Confirmed mismatch'])->assertOk();
    $decision = (int) DB::table('job_listing_review_actions')->where('job_listing_report_id', $report)->value('id');
    Sanctum::actingAs($listing->employer);
    $this->postJson("/api/v1/employer/job-listings/appeals/$decision", ['statement' => 'The salary details were corrected.'])->assertOk();
    Sanctum::actingAs($admin);
    $this->putJson("$endpoint/appeal/$decision", $payload)->assertOk();
    $this->getJson("$endpoint?kind=appeal&assignment=mine")->assertOk()->assertJsonPath('data.items.0.id', $decision);
    $this->getJson("$endpoint?kind=report")->assertOk()->assertJsonCount(0, 'data.items');
});

test('a saved resume stays private through scanner failure and is downloadable after a clean verdict', function (): void {
    config(['private-files.scan_resumes' => true]);
    Storage::fake('local');
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $endpoint = '/api/v1/jobseeker/resumes';
    $resume = $this->post($endpoint, ['resume' => workflowPdf()], ['Accept' => 'application/json'])
        ->assertCreated()->assertJsonPath('data.scanStatus', 'pending')->json('data.id');
    $this->get("$endpoint/$resume/download")->assertNotFound();
    $scanner = $this->mock(ClamAvScanner::class);
    $scanner->shouldReceive('scan')->once()->ordered()->andReturn('unavailable');
    $scanner->shouldReceive('scan')->once()->ordered()->andReturn('clean');
    $this->artisan('files:scan-private')->assertSuccessful();
    $this->getJson($endpoint)->assertJsonPath('data.items.0.scanStatus', 'unavailable');
    $this->get("$endpoint/$resume/download")->assertNotFound();
    $this->travel(6)->minutes();
    $this->artisan('files:scan-private')->assertSuccessful();
    $this->getJson($endpoint)->assertJsonPath('data.items.0.scanStatus', 'clean');
    $this->get("$endpoint/$resume/download")->assertOk()->assertDownload()->assertHeaderContains('Content-Disposition', "filename*=utf-8''candidate.pdf");
    $path = DB::table('saved_resumes')->where('id', $resume)->value('path');
    Storage::disk('local')->put($path, 'Changed after scanning');
    $this->get("$endpoint/$resume/download")->assertNotFound();
});

test('message attachments are retry-safe, scanned, and available only to conversation participants', function (): void {
    Storage::fake('local');
    $application = JobApplication::factory()->create();
    $route = "/api/v1/job-applications/{$application->id}/messages";
    $message = ['body' => 'See the supporting document.', 'clientKey' => (string) Str::uuid()];
    Sanctum::actingAs($application->applicant);
    $id = $this->post($route, $message + ['attachment' => workflowPdf()], ['Accept' => 'application/json'])
        ->assertCreated()->assertJsonPath('data.attachment.scanStatus', 'pending')->json('data.id');
    $this->post($route, $message + ['attachment' => workflowPdf()], ['Accept' => 'application/json'])
        ->assertCreated()->assertJsonPath('data.id', $id);
    $this->assertDatabaseCount('application_message_attachments', 1);
    Sanctum::actingAs($application->jobListing->employer);
    $url = "$route/$id/attachment";
    $this->get($url)->assertNotFound();
    $this->mock(ClamAvScanner::class)->shouldReceive('scan')->once()->andReturn('clean');
    $this->artisan('files:scan-private')->assertSuccessful();
    $this->getJson($route)->assertJsonPath('data.items.0.attachment.scanStatus', 'clean');
    $this->get($url)->assertOk()->assertDownload()->assertHeaderContains('Content-Disposition', "filename*=utf-8''candidate.pdf");
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson($url)->assertForbidden();
});

test('a rejected scan never makes an attachment available for download', function (): void {
    Storage::fake('local');
    $application = JobApplication::factory()->create();
    $route = "/api/v1/job-applications/{$application->id}/messages";
    Sanctum::actingAs($application->applicant);
    $id = $this->post($route, [
        'body' => 'See the document.', 'clientKey' => (string) Str::uuid(), 'attachment' => workflowPdf(),
    ], ['Accept' => 'application/json'])->assertCreated()->json('data.id');
    $this->mock(ClamAvScanner::class)->shouldReceive('scan')->once()->andReturn('rejected');
    $this->artisan('files:scan-private')->assertSuccessful();
    $this->getJson($route)->assertJsonPath('data.items.0.attachment.scanStatus', 'rejected');
    $this->get("$route/$id/attachment")->assertNotFound();
});

test('admins see scanner queue health and can retry only a temporarily unavailable scan', function (): void {
    $this->freezeTime();
    $retryable = (string) Str::uuid();
    $rejected = (string) Str::uuid();
    DB::table('private_file_scans')->insert([
        ['path' => 'resumes/retry.pdf', 'scan_id' => $retryable, 'status' => 'unavailable', 'enqueued_at' => now()->subMinutes(18),
            'scanned_at' => null, 'retry_at' => now()->addMinutes(5), 'sha256' => str_repeat('0', 64)],
        ['path' => 'resumes/rejected.pdf', 'scan_id' => $rejected, 'status' => 'rejected', 'enqueued_at' => now()->subMinutes(25),
            'scanned_at' => now()->subMinute(), 'retry_at' => now(), 'sha256' => str_repeat('0', 64)],
    ]);
    $url = '/api/v1/admin/operations';
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->postJson("$url/file-scans/$retryable/retry")->assertForbidden();
    Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    $this->getJson($url)->assertOk()->assertJsonPath('data.fileScans.waiting', 1)
        ->assertJsonPath('data.fileScans.oldestWaitingMinutes', 18)
        ->assertJsonPath('data.fileScans.retryable', [$retryable]);
    $this->postJson("$url/file-scans/$rejected/retry")->assertNotFound();
    $this->postJson("$url/file-scans/$retryable/retry")->assertAccepted();
    $this->postJson("$url/file-scans/$retryable/retry")->assertNotFound();
    $this->assertDatabaseHas('private_file_scans', ['scan_id' => $retryable, 'status' => 'pending']);
});

test('direct scheduling and accepted candidate changes share working hours and exclude the current slot from its own buffer', function (): void {
    $this->travelTo(CarbonImmutable::parse('2027-01-04T01:00:00Z'));
    $application = JobApplication::factory()->create(['status' => 'shortlisted']);
    $owner = $application->jobListing->employer;
    Sanctum::actingAs($owner);
    $this->putJson('/api/v1/employer/workday/availability', [
        'weekdays' => [1, 2, 3, 4, 5], 'opensAt' => '09:00', 'closesAt' => '17:00', 'timezone' => 'Asia/Bangkok',
        'bufferMinutes' => 20, 'daysOff' => ['2027-01-05'],
    ])->assertOk();
    $payload = ['scheduledAt' => '2027-01-04T08:30:00+07:00', 'durationMinutes' => 30, 'timezone' => 'Asia/Bangkok', 'location' => 'Video'];
    $url = "/api/v1/employer/applications/{$application->id}/interviews";
    $this->postJson($url, $payload)->assertUnprocessable();
    $payload['scheduledAt'] = '2027-01-04T13:00:00+07:00';
    $interview = $this->postJson($url, $payload)->assertCreated()->json('data.id');
    $payload['scheduledAt'] = '2027-01-04T13:10:00+07:00';
    $this->patchJson("/api/v1/employer/interviews/$interview/reschedule", $payload)->assertOk()
        ->assertJsonPath('data.scheduledAt', '2027-01-04T06:10:00.000000Z');
    Sanctum::actingAs($application->applicant);
    $proposal = $this->postJson("/api/v1/jobseeker/interviews/$interview/reschedule-requests", [
        'scheduledAt' => '2027-01-05T12:00:00+07:00', 'timezone' => 'Asia/Bangkok', 'reason' => 'Alternate time',
    ])->assertOk()->json('data.rescheduleProposal.id');
    Sanctum::actingAs($owner);
    $this->patchJson("/api/v1/employer/interviews/$interview/reschedule-requests/$proposal", ['decision' => 'accept'])->assertUnprocessable();
    $this->assertDatabaseHas('interviews', ['id' => $interview, 'scheduled_at' => '2027-01-04 06:10:00']);
});

test('assigned recruiters receive each upcoming and overdue SLA reminder once per stage', function (): void {
    $this->freezeTime();
    $owner = User::factory()->create(['role' => 'employer']);
    $listing = JobListing::factory()->for($owner, 'employer')->create();
    $application = JobApplication::factory()->for($listing)->create([
        'status' => 'reviewing', 'status_changed_at' => now()->subHours(30), 'assigned_recruiter_id' => $owner->id,
    ]);
    JobApplication::factory()->for($listing)->create(['status' => 'reviewing', 'status_changed_at' => now()->subWeek()]);
    Sanctum::actingAs($owner);
    $this->putJson('/api/v1/employer/workday/stage-limits', ['submitted' => 2, 'reviewing' => 2, 'shortlisted' => 5])->assertOk();
    $this->artisan('applications:send-sla-reminders')->expectsOutput('Sent 1 recruiting SLA reminders.')->assertSuccessful();
    $this->artisan('applications:send-sla-reminders')->expectsOutput('Sent 0 recruiting SLA reminders.')->assertSuccessful();
    $this->travel(20)->hours();
    $this->artisan('applications:send-sla-reminders')->expectsOutput('Sent 1 recruiting SLA reminders.')->assertSuccessful();
    $this->artisan('applications:send-sla-reminders')->expectsOutput('Sent 0 recruiting SLA reminders.')->assertSuccessful();
    expect($owner->notifications()->get()->pluck('data.type')->all())
        ->toBe(['recruiting_sla_overdue', 'recruiting_sla_due_soon']);
    expect($owner->notifications()->first()->data['url'])->toBe("/employer/applications/{$application->id}");
});
