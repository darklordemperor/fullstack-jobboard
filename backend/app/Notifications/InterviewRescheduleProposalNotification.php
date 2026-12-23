<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;

final class InterviewRescheduleProposalNotification extends ApplicationNotification
{
    protected function emailPreference(): string
    {
        return 'email_interviews';
    }

    public function __construct(
        public readonly string $jobTitle,
        public readonly bool $requested,
        public readonly ?int $applicationId = null,
    ) {}

    /** @return array{title: string, message: string, type: string, url: string} */
    public function toArray(object $notifiable): array
    {
        $workspace = $this->requested ? 'employer' : 'jobseeker';

        return [
            'title' => $this->translate($notifiable, $this->requested ? 'Interview reschedule requested' : 'Reschedule request declined'),
            'message' => $this->translate($notifiable, $this->requested
                ? 'A candidate proposed a new interview time for :job. Review the request in your interview schedule.'
                : 'The employer declined your request to reschedule the interview for :job. The original time remains in place.', ['job' => $this->jobTitle]),
            'type' => 'interview_reschedule_proposal',
            'url' => $this->applicationPath($workspace, $this->applicationId ?? null, "/{$workspace}/interviews"),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $content = $this->toArray($notifiable);

        return (new MailMessage)->subject($content['title'])->line($content['message'])
            ->action($this->translate($notifiable, 'View application'), $this->dashboardUrl($content['url']));
    }
}
