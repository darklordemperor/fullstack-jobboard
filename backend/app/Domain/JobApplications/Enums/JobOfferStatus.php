<?php

namespace App\Domain\JobApplications\Enums;

enum JobOfferStatus: string
{
    case Pending = 'pending';
    case Accepted = 'accepted';
    case Declined = 'declined';
    case Cancelled = 'cancelled';
    case Revoked = 'revoked';
    case Expired = 'expired';
}
