<?php

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Route;

final class FailingAlertJob implements ShouldQueue
{
    use Queueable;

    public function handle(): void
    {
        throw new RuntimeException('secret detail');
    }
}

beforeEach(function () {
    $probe = stream_socket_server('tcp://127.0.0.1:0');
    $address = stream_socket_get_name($probe, false);
    fclose($probe);

    $this->alertsFile = tempnam(sys_get_temp_dir(), 'alerts');
    $this->slack = Process::env(['ALERTS_FILE' => $this->alertsFile])
        ->start([PHP_BINARY, '-S', $address, base_path('tests/Fixtures/slack-stand-in.php')]);
    for ($try = 0; $try < 100 && ! @fsockopen(...explode(':', $address)); $try++) {
        usleep(50_000);
    }

    $this->alertTo = function (string $path) use ($address): void {
        config([
            'logging.channels.monitoring.channels' => ['null', 'slack'],
            'logging.channels.slack.level' => 'error',
            'logging.channels.slack.handler_with.webhookUrl' => "http://{$address}{$path}",
        ]);
        Log::forgetChannel('monitoring');
        Log::forgetChannel('slack');
    };
    $this->alerts = fn (): array => array_map(json_decode(...), file($this->alertsFile, FILE_IGNORE_NEW_LINES));

    Route::get('/api/v1/broken/{item}', fn () => throw new RuntimeException('secret detail'));
});

afterEach(function () {
    $this->slack->stop();
    unlink($this->alertsFile);
});

test('a server error and a failed job each reach slack without private details', function () {
    ($this->alertTo)('/hook');

    $this->getJson('/api/v1/broken/7?token=private')->assertServerError();
    rescue(fn () => dispatch_sync(new FailingAlertJob), report: false);

    $sent = json_encode(($this->alerts)());
    expect(($this->alerts)())->toHaveCount(2)
        ->and($sent)->toContain('http.server_error')->toContain('broken\/{item}')->toContain('queue.job_failed')
        ->not->toContain('secret')->not->toContain('private');
});

test('warnings do not reach slack when alerts are limited to errors', function () {
    ($this->alertTo)('/hook');

    Log::channel('monitoring')->warning('database.slow_query');

    expect(($this->alerts)())->toBe([]);
});

test('an unavailable slack neither breaks nor stalls the response and leaves a note', function (string $path, string $note) {
    $this->expectErrorLog();
    ($this->alertTo)($path);

    $started = microtime(true);
    $this->getJson('/api/v1/broken/7')->assertServerError()->assertJsonPath('success', false);

    expect(microtime(true) - $started)->toBeLessThan(5.0)
        ->and(file_get_contents(ini_get('error_log')))->toContain("Slack alert not delivered: {$note}")->not->toContain('127.0.0.1');
})->with([
    'webhook was revoked' => ['/revoked', 'HTTP 404'],
    'slack is hanging' => ['/slow', 'Timeout was reached'],
]);
