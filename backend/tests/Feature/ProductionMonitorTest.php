<?php

use Illuminate\Contracts\Queue\Job;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Queue\Events\JobFailed;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

test('server errors are recorded without the exception message or request data', function () {
    $monitoring = captureMonitoring();
    Route::post('/api/v1/monitor/{item}', fn () => throw new RuntimeException('secret detail'));

    $this->postJson('/api/v1/monitor/7?token=private', ['password' => 'private'])->assertServerError();
    $this->getJson('/api/v1/job-listings/999999')->assertNotFound();

    [[$level, $event, $context]] = $monitoring();
    expect($monitoring())->toHaveCount(1)
        ->and([$level, $event])->toBe(['error', 'http.server_error'])
        ->and($context)->toMatchArray(['status' => 500, 'method' => 'POST', 'route' => 'api/v1/monitor/{item}', 'exception' => RuntimeException::class])
        ->and(json_encode($context))->not->toContain('secret')->not->toContain('private');
});

test('failed jobs are recorded by name', function () {
    $monitoring = captureMonitoring();
    $job = Mockery::mock(Job::class, ['resolveName' => 'App\\Jobs\\Example', 'uuid' => 'job-1', 'getQueue' => 'default']);

    event(new JobFailed('redis', $job, new RuntimeException('secret detail')));

    expect($monitoring())->toBe([['error', 'queue.job_failed', [
        'uuid' => 'job-1', 'job' => 'App\\Jobs\\Example', 'connection' => 'redis', 'queue' => 'default', 'exception' => RuntimeException::class,
    ]]]);
});

test('only queries over the threshold are recorded and their values are left out', function () {
    $monitoring = captureMonitoring();
    config(['database.slow_query_ms' => 200]);

    event(new QueryExecuted('select * from users where email = ?', ['person@example.com'], 199.9, DB::connection()));
    event(new QueryExecuted('select * from users where email = ?', ['person@example.com'], 200.0, DB::connection()));
    config(['database.slow_query_ms' => 0]);
    event(new QueryExecuted('select * from users where email = ?', ['person@example.com'], 9000.0, DB::connection()));

    expect($monitoring())->toBe([['warning', 'database.slow_query', [
        'connection' => DB::connection()->getName(), 'milliseconds' => 200.0, 'sql' => 'select * from users where email = ?',
    ]]]);
});
