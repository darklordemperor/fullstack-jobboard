<?php

namespace App\Infrastructure\Notifications;

use App\Application\Interviews\Contracts\InterviewNotifier;
use App\Domain\Interviews\Entities\Interview;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Models\User;
use App\Notifications\InterviewReminder;
use App\Notifications\InterviewRescheduleProposalNotification;
use App\Notifications\InterviewScheduledNotification;
use App\Notifications\InterviewStatusChangedNotification;
use Illuminate\Notifications\Channels\DatabaseChannel;

final class LaravelInterviewNotifier implements InterviewNotifier
{
    public function __construct(private readonly DatabaseChannel $database) {}

    public function notifyBothOfReminder(Interview $interview): void
    {
        foreach ([$interview->candidateId => 'jobseeker', $interview->employerId => 'employer'] as $userId => $workspace) {
            $recipient = User::query()->findOrFail($userId);
            if ($recipient->in_app_interviews) {
                $this->database->send($recipient, new InterviewReminder($interview, $workspace));
            }
        }
    }

    public function notifyCandidateOfSchedule(Interview $interview, bool $rescheduled = false): void
    {
        User::query()->find($interview->candidateId)?->notify(new InterviewScheduledNotification(
            jobTitle: $interview->jobTitle,
            scheduledAt: $interview->scheduledAt,
            timezone: $interview->timezone,
            location: $interview->location,
            rescheduled: $rescheduled,
            applicationId: $interview->jobApplicationId,
        ));
    }

    public function notifyEmployerOfConfirmation(Interview $interview): void
    {
        $this->notifyEmployerOfStatus($interview, 'confirmed');
    }

    public function notifyEmployerOfDecline(Interview $interview): void
    {
        $this->notifyEmployerOfStatus($interview, 'declined');
    }

    public function notifyEmployerOfRescheduleRequest(Interview $interview): void
    {
        User::query()->find($interview->employerId)?->notify(
            new InterviewRescheduleProposalNotification($interview->jobTitle, requested: true, applicationId: $interview->jobApplicationId),
        );
    }

    public function notifyCandidateOfRejectedReschedule(Interview $interview): void
    {
        User::query()->find($interview->candidateId)?->notify(
            new InterviewRescheduleProposalNotification($interview->jobTitle, requested: false, applicationId: $interview->jobApplicationId),
        );
    }

    private function notifyEmployerOfStatus(Interview $interview, string $status): void
    {
        User::query()->find($interview->employerId)?->notify(new InterviewStatusChangedNotification(
            jobTitle: $interview->jobTitle,
            participantName: $interview->candidateName,
            status: $status,
            applicationId: $interview->jobApplicationId,
        ));
    }

    public function notifyCandidateOfCancellation(Interview $interview): void
    {
        $this->notifyCandidateOfStatus($interview, 'cancelled');
    }

    public function notifyCandidateOfCompletion(Interview $interview): void
    {
        $this->notifyCandidateOfStatus($interview, 'completed');
    }

    public function notifyCandidateOfNoShow(Interview $interview): void
    {
        $this->notifyCandidateOfStatus($interview, 'marked as a no-show');
    }

    public function notifyBothOfApplicationCancellation(Interview $interview, JobApplicationStatus $status): void
    {
        $reason = $status === JobApplicationStatus::Hired
            ? 'The candidate accepted the job offer.'
            : "The related application was {$status->value}.";
        $this->notifyCandidateOfStatus($interview, 'cancelled', $reason);
        User::query()->find($interview->employerId)?->notify(new InterviewStatusChangedNotification(
            jobTitle: $interview->jobTitle,
            participantName: $interview->candidateName,
            status: 'cancelled',
            reason: $reason,
            applicationId: $interview->jobApplicationId,
        ));
    }

    private function notifyCandidateOfStatus(Interview $interview, string $status, ?string $reason = null): void
    {
        User::query()->find($interview->candidateId)?->notify(new InterviewStatusChangedNotification(
            jobTitle: $interview->jobTitle,
            participantName: $interview->employerName,
            status: $status,
            reason: $reason,
            applicationId: $interview->jobApplicationId,
        ));
    }
}
