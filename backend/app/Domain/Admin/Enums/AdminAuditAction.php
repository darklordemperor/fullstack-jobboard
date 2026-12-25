<?php

namespace App\Domain\Admin\Enums;

enum AdminAuditAction: string
{
    case RoleChanged = 'role_changed';
    case UserSuspended = 'user_suspended';
    case UserReactivated = 'user_reactivated';
    case ListingReviewed = 'listing_reviewed';
    case DigestRetryRequested = 'digest_retry_requested';
    case AppealResolved = 'appeal_resolved';
    case AccountActivityViewed = 'account_activity_viewed';
}
