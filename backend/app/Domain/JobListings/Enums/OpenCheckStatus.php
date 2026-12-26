<?php

namespace App\Domain\JobListings\Enums;

/** Whether an employer answered if a job without a closing date still accepts applications. */
enum OpenCheckStatus: string
{
    case Waiting = 'waiting';
    case Unanswered = 'unanswered';
}
