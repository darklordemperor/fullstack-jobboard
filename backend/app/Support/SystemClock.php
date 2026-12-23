<?php

namespace App\Support;

use DateTimeImmutable;
use Illuminate\Support\Facades\Date;
use Psr\Clock\ClockInterface;

final class SystemClock implements ClockInterface
{
    public function now(): DateTimeImmutable
    {
        return Date::now('UTC')->toDateTimeImmutable();
    }
}
