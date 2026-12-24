<?php

namespace App\Infrastructure\Notifications;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use OpenSSLAsymmetricKey;
use RuntimeException;

/**
 * Wakes the browser on a phone or computer when a new in-app notification arrives (RFC 8030).
 * The message has no text. The device reads the notification from this site with its own
 * sign-in, so the push service of the browser maker never sees what it says.
 */
final class PushReminders
{
    /** The server calls these addresses, so only the push services of real browsers are accepted. */
    private const string SERVICES = '/^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)$/';

    private const int DEVICES_PER_ACCOUNT = 10;

    public static function accepts(string $endpoint): bool
    {
        $parts = parse_url($endpoint);

        return is_array($parts) && ($parts['scheme'] ?? '') === 'https'
            && preg_match(self::SERVICES, strtolower($parts['host'] ?? '')) === 1
            && array_diff(array_keys($parts), ['scheme', 'host', 'path', 'query']) === [];
    }

    /** The key that browsers need to subscribe, or null when push is not set up. */
    public function publicKey(): ?string
    {
        if (! config('services.push.private_key')) {
            return null;
        }
        $point = openssl_pkey_get_details($this->privateKey())['ec'];

        return self::encode("\x04".str_pad($point['x'], 32, "\0", STR_PAD_LEFT).str_pad($point['y'], 32, "\0", STR_PAD_LEFT));
    }

    public function subscribe(int $userId, string $endpoint): void
    {
        DB::table('push_subscriptions')->upsert([
            ['user_id' => $userId, 'endpoint' => $endpoint, 'endpoint_hash' => hash('sha256', $endpoint), 'created_at' => now()],
        ], ['endpoint_hash'], ['user_id', 'created_at']);
        $extra = DB::table('push_subscriptions')->where('user_id', $userId)->orderByDesc('created_at')->orderByDesc('id')
            ->pluck('id')->slice(self::DEVICES_PER_ACCOUNT);
        DB::table('push_subscriptions')->whereIn('id', $extra)->delete();
    }

    public function unsubscribe(int $userId, string $endpoint): void
    {
        DB::table('push_subscriptions')->where('user_id', $userId)->where('endpoint_hash', hash('sha256', $endpoint))->delete();
    }

    /** Devices that are still signed in subscribe again the next time they open the site. */
    public static function forget(int $userId): void
    {
        DB::table('push_subscriptions')->where('user_id', $userId)->delete();
    }

    public function remind(int $userId): void
    {
        if (! config('services.push.private_key')) {
            return;
        }
        foreach (DB::table('push_subscriptions')->where('user_id', $userId)->pluck('id') as $subscription) {
            SendPushReminder::dispatch((int) $subscription)->afterCommit();
        }
    }

    /** @return bool false when the push service asks to try again later */
    public function deliver(int $subscriptionId): bool
    {
        $subscription = DB::table('push_subscriptions')->join('users', 'users.id', '=', 'push_subscriptions.user_id')
            ->where('push_subscriptions.id', $subscriptionId)->whereNull('users.suspended_at')->first(['push_subscriptions.endpoint']);
        if ($subscription === null || ! self::accepts($subscription->endpoint)) {
            return true;
        }
        $status = Http::withHeaders([
            'Authorization' => 'vapid t='.$this->token($subscription->endpoint).', k='.$this->publicKey(),
            'TTL' => '86400',
            // A waiting reminder is replaced, because the device always reads the newest notification.
            'Topic' => 'notifications',
        ])->timeout(10)->withoutRedirecting()->withBody('', 'application/octet-stream')->post($subscription->endpoint)->status();
        // The person removed the permission or the browser.
        if (in_array($status, [404, 410], true)) {
            DB::table('push_subscriptions')->where('id', $subscriptionId)->delete();
        }

        return $status !== 429 && $status < 500;
    }

    public static function newPrivateKey(): string
    {
        $key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
        if ($key === false || ! openssl_pkey_export($key, $pem)) {
            throw new RuntimeException('A push key could not be created.');
        }

        return (string) preg_replace('/-----[^-]+-----|\s/', '', $pem);
    }

    /** Proves to the push service that the reminder comes from this site (RFC 8292). */
    private function token(string $endpoint): string
    {
        $claims = [
            'aud' => 'https://'.parse_url($endpoint, PHP_URL_HOST),
            'exp' => now()->addHours(12)->getTimestamp(),
            'sub' => 'mailto:'.config('mail.from.address'),
        ];
        $content = self::encode('{"typ":"JWT","alg":"ES256"}').'.'.self::encode(json_encode($claims, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES));
        if (! openssl_sign($content, $signature, $this->privateKey(), OPENSSL_ALGO_SHA256)) {
            throw new RuntimeException('The push message could not be signed.');
        }

        return $content.'.'.self::encode(self::rawSignature($signature));
    }

    private function privateKey(): OpenSSLAsymmetricKey
    {
        $key = openssl_pkey_get_private("-----BEGIN PRIVATE KEY-----\n".chunk_split((string) config('services.push.private_key'), 64, "\n").'-----END PRIVATE KEY-----');

        return $key ?: throw new RuntimeException('PUSH_PRIVATE_KEY is not valid. Create one with php artisan push:key.');
    }

    /** OpenSSL wraps the two numbers of a signature in DER. Tokens need them as 32 bytes each. */
    private static function rawSignature(string $der): string
    {
        $numbers = '';
        $position = 2;
        foreach ([1, 2] as $ignored) {
            $length = ord($der[$position + 1]);
            $numbers .= str_pad(ltrim(substr($der, $position + 2, $length), "\0"), 32, "\0", STR_PAD_LEFT);
            $position += 2 + $length;
        }

        return $numbers;
    }

    private static function encode(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }
}
