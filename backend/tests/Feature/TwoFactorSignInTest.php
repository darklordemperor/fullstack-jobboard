<?php

use App\Infrastructure\Auth\TimeBasedCode;
use App\Infrastructure\Auth\TwoFactorAuthentication;
use App\Models\TwoFactorCredential;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', config('app.frontend_url', 'http://localhost:3000'));
    $this->travelTo('2026-12-24 09:00:00');
});

/** @return array{User, string, list<string>} */
function employerWithTwoFactor(): array
{
    $user = User::factory()->create(['role' => 'employer']);
    $twoFactor = app(TwoFactorAuthentication::class);
    $secret = $twoFactor->prepare($user)['secret'];
    $codes = $twoFactor->confirm($user->id, codeNow($secret));
    // The setup code is spent, so tests start in a new time step.
    test()->travel(1)->minutes();

    return [$user, $secret, $codes];
}

function codeNow(string $secret): string
{
    return TimeBasedCode::at($secret, intdiv(now()->getTimestamp(), 30));
}

function signIn(User $user, ?string $code = null)
{
    return test()->postJson('/api/v1/auth/login', array_filter([
        'email' => $user->email, 'password' => 'password', 'twoFactorCode' => $code,
    ]));
}

test('admins and employers can turn it on and off', function (string $role) {
    $user = User::factory()->create(['role' => $role]);
    $this->actingAs($user);

    $this->getJson('/api/v1/auth/two-factor')->assertOk()->assertJsonPath('data.enabled', false);
    $this->postJson('/api/v1/auth/two-factor', ['currentPassword' => 'wrong'])->assertJsonValidationErrors('currentPassword');

    $setup = $this->postJson('/api/v1/auth/two-factor', ['currentPassword' => 'password'])->assertOk()->json('data');
    expect($setup['url'])->toStartWith('otpauth://totp/')->toContain($setup['secret'], rawurlencode($user->email));
    // Nothing changes until a code proves that the app works.
    $this->getJson('/api/v1/auth/two-factor')->assertJsonPath('data.enabled', false);
    $this->postJson('/api/v1/auth/two-factor/confirm', ['code' => '000000'])->assertJsonValidationErrors('code');

    $confirmed = $this->postJson('/api/v1/auth/two-factor/confirm', ['code' => codeNow($setup['secret'])])->assertOk();
    expect($confirmed->json('data.recoveryCodes'))->toHaveCount(8)
        ->and($confirmed->headers->get('Cache-Control'))->toContain('no-store');
    $this->getJson('/api/v1/auth/two-factor')->assertJsonPath('data', ['enabled' => true, 'recoveryCodesLeft' => 8]);
    $this->postJson('/api/v1/auth/two-factor', ['currentPassword' => 'password'])->assertJsonValidationErrors('currentPassword');

    $this->travel(1)->minutes();
    $this->deleteJson('/api/v1/auth/two-factor', ['currentPassword' => 'password', 'code' => '000000'])->assertJsonValidationErrors('code');
    $this->deleteJson('/api/v1/auth/two-factor', ['currentPassword' => 'password', 'code' => codeNow($setup['secret'])])->assertOk();
    expect(TwoFactorCredential::query()->count())->toBe(0);
})->with(['admin', 'employer']);

test('jobseekers and guests cannot use the settings', function () {
    $this->getJson('/api/v1/auth/two-factor')->assertUnauthorized();
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']));

    $this->getJson('/api/v1/auth/two-factor')->assertForbidden();
    $this->postJson('/api/v1/auth/two-factor', ['currentPassword' => 'password'])->assertForbidden();
    $this->postJson('/api/v1/auth/two-factor/confirm', ['code' => '000000'])->assertForbidden();
    $this->deleteJson('/api/v1/auth/two-factor', ['currentPassword' => 'password', 'code' => '000000'])->assertForbidden();
});

test('the password alone no longer signs in, and each code works once', function () {
    [$user, $secret] = employerWithTwoFactor();

    signIn($user)->assertJsonValidationErrors(['twoFactorCode' => 'Enter the code']);
    signIn($user, '000000')->assertJsonValidationErrors(['twoFactorCode' => 'not valid']);
    $this->assertGuest('web');

    $code = codeNow($secret);
    signIn($user, substr($code, 0, 3).' '.substr($code, 3))->assertOk()->assertJsonPath('data.id', $user->id);
    $this->assertAuthenticatedAs($user, 'web');

    $this->postJson('/api/v1/auth/logout')->assertOk();
    signIn($user, $code)->assertJsonValidationErrors('twoFactorCode');
});

test('a wrong password never reveals that two-factor sign-in is on', function () {
    [$user] = employerWithTwoFactor();

    $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'wrong'])
        ->assertJsonValidationErrors('email')->assertJsonMissingValidationErrors('twoFactorCode');
});

test('a recovery code signs in once', function () {
    [$user, , $codes] = employerWithTwoFactor();

    signIn($user, strtoupper($codes[0]))->assertOk();
    expect(app(TwoFactorAuthentication::class)->recoveryCodesLeft($user->id))->toBe(7);
    $this->postJson('/api/v1/auth/logout')->assertOk();
    signIn($user, $codes[0])->assertJsonValidationErrors('twoFactorCode');
});

test('repeated wrong codes block the account for a while, even with a right code', function () {
    [$user, $secret] = employerWithTwoFactor();
    $twoFactor = app(TwoFactorAuthentication::class);

    foreach (range(1, 10) as $ignored) {
        expect($twoFactor->verify($user->id, '000000'))->toBeFalse();
    }
    expect($twoFactor->verify($user->id, codeNow($secret)))->toBeFalse();

    $this->travel(16)->minutes();
    expect($twoFactor->verify($user->id, codeNow($secret)))->toBeTrue();
});

test('the secret and recovery codes are not readable in the database', function () {
    [$user, $secret, $codes] = employerWithTwoFactor();
    $row = json_encode(DB::table('two_factor_credentials')->where('user_id', $user->id)->first());

    expect($row)->not->toContain($secret)->not->toContain($codes[0])->not->toContain(str_replace('-', '', $codes[0]));
});

test('an operator can help someone who lost their phone', function () {
    [$user] = employerWithTwoFactor();

    $this->artisan('auth:reset-two-factor', ['email' => strtoupper($user->email)])->assertSuccessful();
    signIn($user)->assertOk();
    $this->artisan('auth:reset-two-factor', ['email' => $user->email])->assertFailed();
});
