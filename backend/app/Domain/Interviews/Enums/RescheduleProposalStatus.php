<?php

namespace App\Domain\Interviews\Enums;

enum RescheduleProposalStatus: string
{
    case Pending = 'pending';
    case Accepted = 'accepted';
    case Rejected = 'rejected';
}
