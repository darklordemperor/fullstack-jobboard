<?php

namespace App\Domain\Interviews\Enums;

enum InterviewStatus: string
{
    case Scheduled = 'scheduled';
    case Confirmed = 'confirmed';
    case Cancelled = 'cancelled';
    case Completed = 'completed';
    case Declined = 'declined';
    case NoShow = 'no_show';

    public function isActive(): bool
    {
        return in_array($this, [self::Scheduled, self::Confirmed], true);
    }
}
