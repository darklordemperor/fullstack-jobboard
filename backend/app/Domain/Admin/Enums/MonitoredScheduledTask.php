<?php

namespace App\Domain\Admin\Enums;

enum MonitoredScheduledTask: string
{
    case SavedSearchDigest = 'jobs:saved-search-digests';
    case CloseExpiredListings = 'jobs:close-expired';
    case InterviewReminders = 'interviews:send-reminders';
}
