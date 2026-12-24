<?php

use App\Infrastructure\Notifications\PushReminders;
use App\Infrastructure\Notifications\SendPushReminder;
use App\Models\User;
use App\Notifications\ApplicationMessageReceived;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

const PUSH = '/api/v1/notifications/push';
const DEVICE = 'https://fcm.googleapis.com/fcm/send/device-one';

beforeEach(function () {
    config(['services.push.private_key' => PushReminders::newPrivateKey(), 'mail.from.address' => 'jobs@example.com']);
    Http::preventStrayRequests();
});

function decodeUrlSafe(string $value): string
{
    return base64_decode(strtr($value, '-_', '+/'));
}

test('a new notification wakes each device once without telling the push service what it says', function () {
    Http::fake(['*' => Http::response('', 201)]);
    $user = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($user);
    $this->postJson(PUSH, ['endpoint' => DEVICE])->assertOk();
    $this->postJson(PUSH, ['endpoint' => DEVICE])->assertOk();
    $notification = new ApplicationMessageReceived(1, 'Secret project', 'jobseeker');
    $notification->id = '0f8fad5b-d9cb-469f-a165-70867728950e';

    $user->notifyNow($notification, ['database']);
    $user->notifyNow($notification, ['database']);

    Http::assertSentCount(1);
    Http::assertSent(function (Request $request) {
        preg_match('/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/', $request->header('Authorization')[0], $parts);
        [, $header, $claims, $signature, $key] = $parts;
        $details = json_decode(decodeUrlSafe($claims), true);
        // Rebuild the standard forms, so OpenSSL can confirm the signature with the public key alone.
        $number = static function (string $bytes): string {
            $bytes = ltrim($bytes, "\0");
            $bytes = ord($bytes[0]) > 127 ? "\0".$bytes : $bytes;

            return "\x02".chr(strlen($bytes)).$bytes;
        };
        $raw = decodeUrlSafe($signature);
        $body = $number(substr($raw, 0, 32)).$number(substr($raw, 32));
        $public = "-----BEGIN PUBLIC KEY-----\n".base64_encode(hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200').decodeUrlSafe($key))."\n-----END PUBLIC KEY-----";

        return $request->url() === DEVICE && $request->body() === '' && ! str_contains(json_encode($request->headers()), 'Secret')
            && strlen($raw) === 64 && strlen(decodeUrlSafe($key)) === 65
            && $details['aud'] === 'https://fcm.googleapis.com' && $details['sub'] === 'mailto:jobs@example.com' && $details['exp'] <= now()->addDay()->getTimestamp()
            && json_decode(decodeUrlSafe($header), true) === ['typ' => 'JWT', 'alg' => 'ES256']
            && openssl_verify("{$header}.{$claims}", "\x30".chr(strlen($body)).$body, $public, OPENSSL_ALGO_SHA256) === 1;
    });
});

test('the server only calls the push services of browsers', function (string $endpoint, bool $accepted) {
    Sanctum::actingAs(User::factory()->create());

    $this->postJson(PUSH, ['endpoint' => $endpoint])->assertStatus($accepted ? 200 : 422);
    $this->assertDatabaseCount('push_subscriptions', $accepted ? 1 : 0);
})->with([
    'Chrome' => [DEVICE, true],
    'Firefox' => ['https://updates.push.services.mozilla.com/wpush/v2/abc', true],
    'Edge' => ['https://wns2-sg2p.notify.windows.com/w/?token=abc', true],
    'Safari' => ['https://web.push.apple.com/abc', true],
    'inside the network' => ['https://redis:6379/', false],
    'cloud metadata' => ['http://169.254.169.254/latest', false],
    'no encryption' => ['http://fcm.googleapis.com/fcm/send/a', false],
    'other port' => ['https://fcm.googleapis.com:8443/a', false],
    'user part' => ['https://fcm.googleapis.com@evil.example/a', false],
    'lookalike' => ['https://fcm.googleapis.com.evil.example/a', false],
    'lookalike start' => ['https://evilpush.apple.com/a', false],
]);

test('a device that is gone is forgotten and a busy push service is tried again', function (int $status, int $left, bool $done) {
    Http::fake(['*' => Http::response('', $status)]);
    $user = User::factory()->create();
    $reminders = app(PushReminders::class);
    $reminders->subscribe($user->id, DEVICE);

    expect($reminders->deliver((int) DB::table('push_subscriptions')->value('id')))->toBe($done);
    $this->assertDatabaseCount('push_subscriptions', $left);
})->with([[201, 1, true], [410, 0, true], [404, 0, true], [429, 1, false], [503, 1, false]]);

test('turning it off, a suspension or signing out elsewhere stops the reminders', function () {
    Http::fake();
    $user = User::factory()->create();
    $reminders = app(PushReminders::class);
    $reminders->subscribe($user->id, DEVICE);
    $user->forceFill(['suspended_at' => now()])->save();
    expect($reminders->deliver((int) DB::table('push_subscriptions')->value('id')))->toBeTrue();
    Http::assertNothingSent();
    $user->forceFill(['suspended_at' => null])->save();

    Sanctum::actingAs(User::factory()->create());
    $this->deleteJson(PUSH, ['endpoint' => DEVICE])->assertOk();
    $this->assertDatabaseCount('push_subscriptions', 1);
    Sanctum::actingAs($user);
    $this->deleteJson(PUSH, ['endpoint' => DEVICE])->assertOk();
    $this->assertDatabaseEmpty('push_subscriptions');

    config(['session.driver' => 'database']);
    $reminders->subscribe($user->id, DEVICE);
    $this->actingAs($user, 'web')->withHeader('Origin', 'http://localhost:3000')->deleteJson('/api/v1/auth/sessions')->assertOk();
    $this->assertDatabaseEmpty('push_subscriptions');
});

test('one account keeps its ten newest devices', function () {
    $user = User::factory()->create();
    foreach (range(1, 12) as $device) {
        app(PushReminders::class)->subscribe($user->id, "https://web.push.apple.com/{$device}");
    }

    expect(DB::table('push_subscriptions')->count())->toBe(10)
        ->and(DB::table('push_subscriptions')->where('endpoint', 'https://web.push.apple.com/1')->exists())->toBeFalse();
});

test('without a key the feature is off', function () {
    config(['services.push.private_key' => null]);
    Queue::fake();
    $user = User::factory()->create();
    DB::table('push_subscriptions')->insert(['user_id' => $user->id, 'endpoint' => DEVICE, 'endpoint_hash' => hash('sha256', DEVICE), 'created_at' => now()]);
    Sanctum::actingAs($user);

    $this->getJson(PUSH)->assertOk()->assertJsonPath('data.publicKey', null);
    $this->postJson(PUSH, ['endpoint' => DEVICE])->assertNotFound();
    $user->notifyNow(new ApplicationMessageReceived(1, 'Job', 'jobseeker'), ['database']);
    Queue::assertNotPushed(SendPushReminder::class);
    $this->artisan('push:key')->expectsOutputToContain('PUSH_PRIVATE_KEY=')->assertSuccessful();
});
