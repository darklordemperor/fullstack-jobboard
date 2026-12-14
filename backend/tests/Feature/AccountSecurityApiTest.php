<?php

use App\Models\JobListing;
use App\Models\User;
use App\Notifications\ResetAccountPassword;
use App\Notifications\VerifyAccountEmail;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\Sanctum;

function emailedVerificationPath(User $user, VerifyAccountEmail $notification): string
{
    parse_str(parse_url($notification->toMail($user)->actionUrl, PHP_URL_FRAGMENT), $parameters);

    return $parameters['verification'];
}

test('registration sends a verification link and a confirmed seeker can apply', function () {
    Notification::fake();
    $this->withHeader('referer', 'http://localhost:3000')->postJson('/api/v1/auth/register', [
        'name' => 'Pending Candidate',
        'email' => 'pending-candidate@example.test',
        'password' => 'safe-password-1',
        'password_confirmation' => 'safe-password-1',
    ])->assertCreated()->assertJsonPath('data.emailVerified', false);

    $candidate = User::query()->where('email', 'pending-candidate@example.test')->firstOrFail();
    $job = JobListing::factory()->published()->create();
    $application = ['coverLetter' => 'This role fits my past experience and I would welcome the chance to discuss it.'];
    $notification = Notification::sent($candidate, VerifyAccountEmail::class)->sole();
    $link = emailedVerificationPath($candidate, $notification);

    Sanctum::actingAs($candidate);
    $this->postJson("/api/v1/job-listings/{$job->id}/applications", $application)
        ->assertForbidden()->assertJsonPath('message', 'Verify your email address before continuing.');
    $this->postJson('/api/v1/auth/email-verification')->assertOk();
    Notification::assertSentToTimes($candidate, VerifyAccountEmail::class, 2);
    $this->postJson($link)->assertOk();
    $this->postJson($link)->assertOk();
    $candidate->refresh();
    expect($candidate->hasVerifiedEmail())->toBeTrue();
    $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.emailVerified', true);
    $this->postJson("/api/v1/job-listings/{$job->id}/applications", $application)->assertCreated();
});

test('unverified employer can draft but must verify before publishing', function () {
    Notification::fake();
    $employer = User::factory()->unverified()->create(['role' => 'employer']);
    $job = JobListing::factory()->for($employer, 'employer')->create();
    Sanctum::actingAs($employer);

    $path = "/api/v1/employer/job-listings/{$job->id}/publish";
    $this->postJson($path)->assertForbidden();
    $this->postJson(emailedVerificationPath($employer, new VerifyAccountEmail))->assertOk();
    $employer->refresh();
    $this->postJson($path)->assertOk()->assertJsonPath('data.status', 'published');
});

test('email changes revoke verification and outstanding password reset tokens', function () {
    Notification::fake();
    $user = User::factory()->create(['email' => 'old@example.test']);
    $oldLink = emailedVerificationPath($user, new VerifyAccountEmail);
    $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();
    Sanctum::actingAs($user);

    $this->patchJson('/api/v1/auth/profile', ['name' => $user->name, 'email' => 'new@example.test'])
        ->assertOk()->assertJsonPath('data.emailVerified', false);
    $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'old@example.test']);
    $this->postJson($oldLink)->assertForbidden();
    $update = Notification::sent($user, VerifyAccountEmail::class)->sole();
    $this->postJson(emailedVerificationPath($user->refresh(), $update))->assertOk();
});

test('email verification rejects tampered and expired signatures', function () {
    $user = User::factory()->unverified()->create();
    $path = emailedVerificationPath($user, new VerifyAccountEmail);
    expect($path)->toMatch('~/[a-f0-9]{64}\?~');
    $this->postJson($path.'&extra=1')->assertForbidden();
    $expired = URL::temporarySignedRoute('auth.email.verify', now()->subMinute(), [
        'id' => $user->id,
        'hash' => hash('sha256', $user->email),
    ], absolute: false);
    $this->postJson($expired)->assertForbidden();
    expect($user->refresh()->hasVerifiedEmail())->toBeFalse();
});

test('password recovery has a uniform response and consumes its reset token', function () {
    Notification::fake();
    $user = User::factory()->create(['email' => 'recover@example.test', 'password' => Hash::make('old-password')]);
    $suspended = User::factory()->create(['email' => 'suspended@example.test', 'suspended_at' => now()]);
    $requestPath = '/api/v1/auth/forgot-password';
    $expected = $this->postJson($requestPath, ['email' => $user->email])->assertOk()->json();
    $this->postJson($requestPath, ['email' => 'missing@example.test'])->assertOk()->assertExactJson($expected);
    $this->postJson($requestPath, ['email' => $suspended->email])->assertOk()->assertExactJson($expected);
    Notification::assertNotSentTo($suspended, ResetAccountPassword::class);
    $notification = Notification::sent($user, ResetAccountPassword::class)->sole();
    $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email, 'token' => $notification->token]);

    $payload = [
        'email' => $user->email,
        'token' => $notification->token,
        'password' => 'new-password-123!',
        'password_confirmation' => 'new-password-123!',
    ];
    $token = $user->createToken('test active session')->accessToken;
    $resetPath = '/api/v1/auth/reset-password';
    $this->postJson($resetPath, array_replace($payload, ['token' => 'invalid']))->assertUnprocessable();
    $this->postJson($resetPath, $payload)->assertOk();
    $this->postJson($resetPath, $payload)->assertUnprocessable();
    $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token->id]);
    $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
    expect(Hash::check($payload['password'], $user->refresh()->password))->toBeTrue();
});

test('an expired password reset link cannot change the password', function () {
    Notification::fake();
    $user = User::factory()->create();
    $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();
    $notification = Notification::sent($user, ResetAccountPassword::class)->sole();
    $this->travel(61)->minutes();
    $this->postJson('/api/v1/auth/reset-password', [
        'email' => $user->email,
        'token' => $notification->token,
        'password' => 'new-password-123!',
        'password_confirmation' => 'new-password-123!',
    ])->assertUnprocessable();
    expect(Hash::check('new-password-123!', $user->refresh()->password))->toBeFalse();
});
