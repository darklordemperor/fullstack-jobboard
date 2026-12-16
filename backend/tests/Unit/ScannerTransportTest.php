<?php

use App\Infrastructure\Storage\ClamAvScanner;
use Tests\TestCase;

uses(TestCase::class);

it('checks framed uploads against a loopback scanner stub', function (string $reply, string $expected) {
    if (! function_exists('pcntl_fork')) {
        $this->markTestSkipped('Requires pcntl in the test container');
    }
    $socket = stream_socket_server('tcp://127.0.0.1:0');
    config(['private-files.clamd_socket' => 'tcp://'.stream_socket_get_name($socket, false)]);
    $body = str_repeat('a', 65536).'end';
    $pid = pcntl_fork();
    expect($pid)->toBeGreaterThanOrEqual(0);
    if ($pid === 0) {
        $client = stream_socket_accept($socket, 5);
        if (! $client) {
            exit(1);
        }
        stream_set_timeout($client, 4);
        $expectedFrame = "zINSTREAM\0".pack('N', 65536).substr($body, 0, 65536).pack('N', 3).'end'.pack('N', 0);
        $actual = stream_get_contents($client, strlen($expectedFrame));
        fwrite($client, $reply."\0");
        fclose($client);
        exit($actual === $expectedFrame ? 0 : 1);
    }
    try {
        $result = app(ClamAvScanner::class)->scan($body);
    } finally {
        pcntl_waitpid($pid, $status);
        fclose($socket);
    }
    expect(pcntl_wexitstatus($status))->toBe(0)->and($result)->toBe($expected);
})->with([['stream: OK', 'clean'], ['stream: test FOUND', 'rejected'], ['stream: ERROR', 'unavailable']]);
