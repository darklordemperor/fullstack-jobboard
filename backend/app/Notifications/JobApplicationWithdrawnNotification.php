<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;

class JobApplicationWithdrawnNotification extends ApplicationNotification
{
    public function __construct(
        public readonly string $applicantName,
        public readonly string $jobTitle,
        public readonly ?int $applicationId = null,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'title' => $this->translate($notifiable, 'Application withdrawn'),
            'message' => $this->translate($notifiable, ':candidate withdrew their application for :job.', ['candidate' => $this->applicantName, 'job' => $this->jobTitle]),
            'type' => 'application_withdrawn',
            'url' => $this->applicationPath('employer', $this->applicationId ?? null, '/employer/jobs'),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $content = $this->toArray($notifiable);

        return (new MailMessage)
            ->subject($this->translate($notifiable, 'Application withdrawn for :job', ['job' => $this->jobTitle]))
            ->greeting($this->translate($notifiable, 'Candidate update'))
            ->line($content['message'])
            ->action($this->translate($notifiable, 'View application'), $this->dashboardUrl($content['url']));
    }
}
