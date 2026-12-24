<?php

use App\Infrastructure\Auth\TimeBasedCode;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    config(['session.driver' => 'database']);
    $this->withHeader('Origin', config('app.frontend_url', 'http://localhost:3000'));
    $this->travelTo('2026-12-25 09:00:00');
    $this->user = User::factory()->create(['role' => 'employer']);
});

const CHROME_ON_WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const SAFARI_ON_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1';

function signedInElsewhere(User $user, string $id, string $agent = SAFARI_ON_IPHONE, int $minutesAgo = 5): void
{
    DB::table('sessions')->insert([
        'id' => $id, 'user_id' => $user->id, 'ip_address' => '203.0.113.7', 'user_agent' => $agent,
        'payload' => '', 'last_activity' => now()->subMinutes($minutesAgo)->getTimestamp(),
    ]);
}

/** Signs in through the API, so this browser has a real session row. */
function signInHere(User $user): void
{
    $login = test()->withHeader('User-Agent', CHROME_ON_WINDOWS)
        ->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'password'])->assertOk();
    $cookie = $login->getCookie(config('session.cookie'));
    test()->withCredentials()->withCookie($cookie->getName(), $cookie->getValue());
}

test('the list shows active sign-ins of this account only, with this one first', function () {
    signInHere($this->user);
    signedInElsewhere($this->user, 'phone', minutesAgo: 0);
    signedInElsewhere($this->user, 'expired', minutesAgo: 60 * 24);
    signedInElsewhere(User::factory()->create(), 'stranger');

    $response = $this->getJson('/api/v1/auth/sessions')->assertOk()->assertJsonCount(2, 'data.items')
        ->assertJsonPath('data.items.0.current', true)
        ->assertJsonPath('data.items.0.browser', 'Chrome')->assertJsonPath('data.items.0.system', 'Windows')
        ->assertJsonPath('data.items.1', [
            'id' => hash('sha256', 'phone'), 'current' => false, 'browser' => 'Safari', 'system' => 'iPhone',
            'ipAddress' => '203.0.113.7', 'lastActiveAt' => '2026-12-25T09:00:00Z',
        ]);
    // The real session ID would let someone take the session over.
    expect($response->getContent())->not->toContain('"phone"')
        ->and($response->headers->get('Cache-Control'))->toContain('no-store');
});

test('one other sign-in can be ended, but not this one or somebody else\'s', function () {
    signInHere($this->user);
    signedInElsewhere($this->user, 'phone');
    signedInElsewhere($this->user, 'tablet');
    signedInElsewhere(User::factory()->create(), 'stranger');
    $here = $this->getJson('/api/v1/auth/sessions')->json('data.items.0.id');

    $this->deleteJson('/api/v1/auth/sessions/'.hash('sha256', 'phone'))->assertOk();
    $this->deleteJson('/api/v1/auth/sessions/'.hash('sha256', 'phone'))->assertNotFound();
    $this->deleteJson('/api/v1/auth/sessions/'.hash('sha256', 'stranger'))->assertNotFound();
    $this->deleteJson("/api/v1/auth/sessions/{$here}")->assertNotFound();

    expect(DB::table('sessions')->whereIn('id', ['phone', 'tablet', 'stranger'])->orderBy('id')->pluck('id')->all())->toBe(['stranger', 'tablet']);
    $this->getJson('/api/v1/auth/me')->assertOk();
});

test('every other sign-in can be ended at once', function () {
    signInHere($this->user);
    signedInElsewhere($this->user, 'phone');
    signedInElsewhere($this->user, 'tablet');
    signedInElsewhere(User::factory()->create(), 'stranger');

    $this->deleteJson('/api/v1/auth/sessions')->assertOk()->assertJsonPath('data.ended', 2);
    $this->getJson('/api/v1/auth/sessions')->assertOk()->assertJsonCount(1, 'data.items');
    expect(DB::table('sessions')->where('id', 'stranger')->exists())->toBeTrue();
});

test('turning on two-factor sign-in ends the other sign-ins', function () {
    signInHere($this->user);
    signedInElsewhere($this->user, 'phone');

    $secret = $this->postJson('/api/v1/auth/two-factor', ['currentPassword' => 'password'])->assertOk()->json('data.secret');
    $this->postJson('/api/v1/auth/two-factor/confirm', ['code' => '000000'])->assertUnprocessable();
    expect(DB::table('sessions')->where('id', 'phone')->exists())->toBeTrue();

    $code = TimeBasedCode::at($secret, intdiv(now()->getTimestamp(), 30));
    $this->postJson('/api/v1/auth/two-factor/confirm', ['code' => $code])->assertOk();
    expect(DB::table('sessions')->where('id', 'phone')->exists())->toBeFalse();
    $this->getJson('/api/v1/auth/me')->assertOk();
});

test('a new password ends the other sign-ins, and a new name does not', function () {
    signInHere($this->user);
    signedInElsewhere($this->user, 'phone');
    $profile = ['name' => 'New Name', 'email' => $this->user->email];

    $this->patchJson('/api/v1/auth/profile', $profile)->assertOk();
    expect(DB::table('sessions')->where('id', 'phone')->exists())->toBeTrue();

    $this->patchJson('/api/v1/auth/profile', $profile + [
        'currentPassword' => 'password', 'newPassword' => 'another-password', 'newPassword_confirmation' => 'another-password',
    ])->assertOk();
    expect(DB::table('sessions')->where('id', 'phone')->exists())->toBeFalse();
});

test('guests have no list', function () {
    $this->getJson('/api/v1/auth/sessions')->assertUnauthorized();
    $this->deleteJson('/api/v1/auth/sessions')->assertUnauthorized();
});
