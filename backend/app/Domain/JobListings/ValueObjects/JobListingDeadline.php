<?php

namespace App\Domain\JobListings\ValueObjects;

use DateTimeImmutable;
use DateTimeInterface;
use DateTimeZone;

final class JobListingDeadline
{
    public const string TIME_ZONE = 'Asia/Bangkok';

    public static function today(DateTimeInterface $instant): string
    {
        return DateTimeImmutable::createFromInterface($instant)->setTimezone(new DateTimeZone(self::TIME_ZONE))->format('Y-m-d');
    }

    public static function passed(?string $deadline, DateTimeInterface $instant): bool
    {
        return $deadline !== null && $deadline < self::today($instant);
    }
}
