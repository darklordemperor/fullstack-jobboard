<?php

namespace App\Infrastructure\Auth;

/** Six-digit codes that change every 30 seconds (RFC 6238 with SHA-1, as authenticator apps use). */
final class TimeBasedCode
{
    private const string ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    public static function newSecret(): string
    {
        $secret = '';
        foreach (str_split(random_bytes(32)) as $byte) {
            $secret .= self::ALPHABET[ord($byte) & 31];
        }

        return $secret;
    }

    public static function at(#[\SensitiveParameter] string $secret, int $step): string
    {
        $hash = hash_hmac('sha1', pack('J', $step), self::decode($secret), true);
        $offset = ord($hash[19]) & 15;
        $number = unpack('N', substr($hash, $offset, 4))[1] & 0x7FFFFFFF;

        return str_pad((string) ($number % 1_000_000), 6, '0', STR_PAD_LEFT);
    }

    /** Returns the matching time step. One step either side allows for a phone clock that is slightly off. */
    public static function matchingStep(#[\SensitiveParameter] string $secret, #[\SensitiveParameter] string $code, int $timestamp): ?int
    {
        $now = intdiv($timestamp, 30);
        foreach ([$now, $now - 1, $now + 1] as $step) {
            if (hash_equals(self::at($secret, $step), $code)) {
                return $step;
            }
        }

        return null;
    }

    private static function decode(string $secret): string
    {
        $bits = '';
        foreach (str_split($secret) as $character) {
            $bits .= str_pad(decbin((int) strpos(self::ALPHABET, $character)), 5, '0', STR_PAD_LEFT);
        }

        return implode('', array_map(
            static fn (string $byte): string => chr((int) bindec($byte)),
            str_split(substr($bits, 0, intdiv(strlen($bits), 8) * 8), 8),
        ));
    }
}
