<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

beforeEach(function () {
    putenv('STAGING_CANDIDATE_EMAIL=release-check@jobboard.test');
    putenv('STAGING_CANDIDATE_PASSWORD=a-long-test-password');
    app()->detectEnvironment(fn (): string => 'staging');
});

afterEach(function () {
    putenv('STAGING_CANDIDATE_EMAIL');
    putenv('STAGING_CANDIDATE_PASSWORD');
});

test('the first release gets a verified candidate and later releases leave it unchanged', function () {
    $this->artisan('staging:ensure-candidate')->assertSuccessful();

    $candidate = User::query()->sole();
    expect($candidate->role)->toBe('jobseeker')
        ->and($candidate->hasVerifiedEmail())->toBeTrue()
        ->and(Hash::check('a-long-test-password', $candidate->password))->toBeTrue();

    putenv('STAGING_CANDIDATE_PASSWORD=another-long-password');
    $this->artisan('staging:ensure-candidate')->assertSuccessful();

    expect(User::query()->sole()->password)->toBe($candidate->password);
});

test('it never takes over another type of account', function () {
    $employer = User::factory()->create(['email' => 'release-check@jobboard.test', 'role' => 'employer']);

    $this->artisan('staging:ensure-candidate')->assertFailed();

    expect($employer->refresh()->role)->toBe('employer');
});

test('it creates nothing outside staging or with a short password', function (string $environment, string $password) {
    app()->detectEnvironment(fn (): string => $environment);
    putenv("STAGING_CANDIDATE_PASSWORD={$password}");

    $this->artisan('staging:ensure-candidate')->assertFailed();

    expect(User::query()->count())->toBe(0);
})->with([
    'production' => ['production', 'a-long-test-password'],
    'short password' => ['staging', 'short'],
]);
