<?php

namespace App\Infrastructure\Notifications;

use App\Application\JobApplications\Contracts\JobApplicationNotifier;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Models\User;
use App\Notifications\ApplicationMessageReceived;
use App\Notifications\JobApplicationStatusChangedNotification;
use App\Notifications\JobApplicationWithdrawnNotification;
use App\Notifications\JobOfferNotification;
use App\Notifications\NewJobApplicationNotification;

final class LaravelJobApplicationNotifier implements JobApplicationNotifier
{
    public function __construct(private readonly RecruitingTeamRepository $teams) {}

    public function notifyOfMessage(JobApplication $application, bool $toApplicant): void
    {
        $assigned = $application->assignedRecruiterId;
        $notifyRecruiter = ! $toApplicant && $assigned !== null && $assigned !== $application->employerId
            && $this->teams->permissions($application->employerId, $assigned, false)?->manageApplications;
        $recipient = User::query()->find($toApplicant ? $application->applicantId : ($notifyRecruiter ? $assigned : $application->employerId));
        if ($recipient === null) {
            return;
        }

        $notification = new ApplicationMessageReceived(
            $application->id,
            $application->jobTitle,
            $toApplicant ? 'jobseeker' : 'employer',
            $notifyRecruiter ? $application->employerId : null,
        );
        if ($notification->prefersInApp($recipient) && ! $notification->withDelay($recipient, 'database')) {
            $recipient->notifyNow($notification, ['database']);
        }
        $recipient->notify($notification);
    }

    public function notifyEmployerOfNewApplication(JobApplication $application): void
    {
        User::query()->find($application->employerId)?->notify(new NewJobApplicationNotification(
            applicantName: $application->applicantName,
            jobTitle: $application->jobTitle,
            applicationId: $application->id,
        ));
    }

    public function notifyEmployerOfWithdrawal(JobApplication $application): void
    {
        User::query()->find($application->employerId)?->notify(new JobApplicationWithdrawnNotification(
            applicantName: $application->applicantName,
            jobTitle: $application->jobTitle,
            applicationId: $application->id,
        ));
    }

    public function notifyApplicantOfStatusChange(JobApplication $application): void
    {
        User::query()->find($application->applicantId)?->notify(new JobApplicationStatusChangedNotification(
            jobTitle: $application->jobTitle,
            status: $application->status->value,
            applicationId: $application->id,
        ));
    }

    public function notifyApplicantOfOffer(JobApplication $application): void
    {
        User::query()->find($application->applicantId)?->notify(new JobOfferNotification(
            title: 'Job offer received',
            message: 'You received a job offer for :job.',
            url: "/jobseeker/applications/{$application->id}",
            parameters: ['job' => $application->jobTitle],
        ));
    }

    public function notifyEmployerOfOfferDecision(JobApplication $application): void
    {
        $decision = $application->offer->status->value;
        User::query()->find($application->employerId)?->notify(new JobOfferNotification(
            title: 'Job offer :status',
            message: ':candidate :status your job offer for :job.',
            url: "/employer/applications/{$application->id}",
            parameters: ['candidate' => $application->applicantName, 'status' => $decision, 'job' => $application->jobTitle],
        ));
    }

    public function notifyApplicantOfRevokedOffer(JobApplication $application): void
    {
        User::query()->find($application->applicantId)?->notify(new JobOfferNotification(
            title: 'Job offer withdrawn',
            message: 'The employer withdrew the job offer for :job.',
            url: "/jobseeker/applications/{$application->id}",
            parameters: ['job' => $application->jobTitle],
        ));
    }
}
