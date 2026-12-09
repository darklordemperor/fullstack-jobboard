<?php

namespace App\Domain\JobApplications\Enums;

enum JobApplicationNextAction: string
{
    case ReviewApplication = 'review_application';
    case DecideNextStep = 'decide_next_step';
    case ConfirmInterview = 'confirm_interview';
    case AttendInterview = 'attend_interview';
    case ReviewReschedule = 'review_reschedule';
    case RecordInterviewOutcome = 'record_interview_outcome';
    case ReviewUnconfirmedInterview = 'review_unconfirmed_interview';
    case RespondToOffer = 'respond_to_offer';
    case None = 'none';

    public function actor(): string
    {
        return match ($this) {
            self::ConfirmInterview, self::RespondToOffer => 'jobseeker',
            self::AttendInterview => 'both',
            self::None => 'none',
            default => 'employer',
        };
    }
}
