<?php

namespace App\Domain\Admin\Enums;

enum MonitoredScheduledTask: string
{
    case SavedSearchDigest = 'jobs:saved-search-digests';
    case CloseExpiredListings = 'jobs:close-expired';
    case InterviewReminders = 'interviews:send-reminders';
    case PrivateScans = 'files:scan-private';
    case StageReminders = 'applications:send-sla-reminders';
    case Deadlines = 'jobs:deadline-reminders';
}
