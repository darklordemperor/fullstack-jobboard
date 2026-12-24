<?php

namespace App\Application\Auth\Contracts;

interface TwoFactorVerifier
{
    public function isEnabled(int $userId): bool;

    /** Accepts an authenticator code or a recovery code. Each works once. */
    public function verify(int $userId, #[\SensitiveParameter] string $code): bool;
}
