<?php

namespace App\Application\Auth\Exceptions;

use RuntimeException;

final class TwoFactorCodeRejected extends RuntimeException
{
    public static function missing(): self
    {
        return new self('Enter the code from your authenticator app.');
    }

    public static function invalid(): self
    {
        return new self('That code is not valid. Wait for a new code and try again.');
    }
}
