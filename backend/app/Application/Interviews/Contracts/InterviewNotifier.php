<?php

namespace App\Application\Interviews\Contracts;

use App\Domain\Interviews\Entities\Interview;
use App\Domain\JobApplications\Enums\JobApplicationStatus;

interface InterviewNotifier
{
    public function notifyCandidateOfSchedule(Interview $interview, bool $rescheduled = false): void;

    public function notifyEmployerOfConfirmation(Interview $interview): void;

    public function notifyEmployerOfDecline(Interview $interview): void;

    public function notifyEmployerOfRescheduleRequest(Interview $interview): void;

    public function notifyCandidateOfRejectedReschedule(Interview $interview): void;

    public function notifyCandidateOfCancellation(Interview $interview): void;

    public function notifyBothOfApplicationCancellation(Interview $interview, JobApplicationStatus $status): void;

    public function notifyCandidateOfCompletion(Interview $interview): void;

    public function notifyCandidateOfNoShow(Interview $interview): void;

    public function notifyBothOfReminder(Interview $interview): void;
}
