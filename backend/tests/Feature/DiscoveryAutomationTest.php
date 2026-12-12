<?php

use App\Infrastructure\Storage\ClamAvScanner;
use App\Infrastructure\Storage\PrivateFileScans;
use Illuminate\Support\Facades\Storage;

test('private scans show failure then recovery and recruiter commands record completion', function () {
    $contents = "%PDF-1.4\n%%EOF";
    Storage::fake('local')->put('test.pdf', $contents);
    $files = app(PrivateFileScans::class);
    $files->enqueue('test.pdf', $contents);
    $this->mock(ClamAvScanner::class)->shouldReceive('scan')->twice()->andReturn('unavailable', 'clean');
    $this->artisan('files:scan-private')->assertSuccessful();
    $this->assertDatabaseHas('scheduled_task_runs', ['command' => 'files:scan-private', 'status' => 'failed', 'failed' => 1]);
    $this->travel(6)->minutes();
    $this->artisan('files:scan-private')->assertSuccessful();
    expect($files->status('test.pdf'))->toBe('clean');
    $this->assertDatabaseHas('scheduled_task_runs', ['command' => 'files:scan-private', 'status' => 'succeeded', 'processed' => 1]);
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    $this->assertDatabaseHas('scheduled_task_runs', ['command' => 'applications:send-sla-reminders', 'status' => 'succeeded']);
});
