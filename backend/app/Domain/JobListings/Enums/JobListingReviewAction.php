<?php

namespace App\Domain\JobListings\Enums;

enum JobListingReviewAction: string
{
    case Dismiss = 'dismiss';
    case Hide = 'hide';
    case Restore = 'restore';
    case RequestChanges = 'request_changes';
}
