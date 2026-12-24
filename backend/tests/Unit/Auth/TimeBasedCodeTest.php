<?php

use App\Infrastructure\Auth\TimeBasedCode;

// The secret "12345678901234567890" in base32, from RFC 6238 appendix B.
const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

test('codes match the published test values', function (int $timestamp, string $code) {
    expect(TimeBasedCode::at(RFC_SECRET, intdiv($timestamp, 30)))->toBe($code)
        ->and(TimeBasedCode::matchingStep(RFC_SECRET, $code, $timestamp))->toBe(intdiv($timestamp, 30));
})->with([
    [59, '287082'],
    [1_111_111_109, '081804'],
    [1_111_111_111, '050471'],
    [1_234_567_890, '005924'],
    [2_000_000_000, '279037'],
    [20_000_000_000, '353130'],
]);

test('a code is accepted one step early or late and no further', function () {
    $code = TimeBasedCode::at(RFC_SECRET, 1000);

    expect(TimeBasedCode::matchingStep(RFC_SECRET, $code, 1001 * 30))->toBe(1000)
        ->and(TimeBasedCode::matchingStep(RFC_SECRET, $code, 999 * 30))->toBe(1000)
        ->and(TimeBasedCode::matchingStep(RFC_SECRET, $code, 1002 * 30))->toBeNull()
        ->and(TimeBasedCode::matchingStep(RFC_SECRET, $code, 998 * 30))->toBeNull();
});

test('new secrets are random and readable by authenticator apps', function () {
    expect(TimeBasedCode::newSecret())->toMatch('/^[A-Z2-7]{32}$/')
        ->not->toBe(TimeBasedCode::newSecret());
});
