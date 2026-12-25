<?php

namespace App\Domain\Auth\Enums;

enum EmployerClosureReason: string
{
    case HiringComplete = 'hiring_complete';
    case FewApplicants = 'few_applicants';
    case NotHiring = 'not_hiring';
    case OtherService = 'other_service';
    case HardToUse = 'hard_to_use';
    case Other = 'other';
    /** The employer skipped the question. */
    case Unspecified = 'unspecified';
}
