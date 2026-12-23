<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;

class NewJobApplicationNotification extends ApplicationNotification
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
            'title' => $this->translate($notifiable, 'New candidate application'),
            'message' => $this->translate($notifiable, ':candidate submitted an application for :job.', ['candidate' => $this->applicantName, 'job' => $this->jobTitle]),
            'type' => 'new_application',
            'url' => $this->applicationPath('employer', $this->applicationId ?? null, '/employer/jobs'),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $content = $this->toArray($notifiable);

        return (new MailMessage)
            ->subject($this->translate($notifiable, 'New application for :job', ['job' => $this->jobTitle]))
            ->greeting($this->translate($notifiable, 'A new candidate applied'))
            ->line($content['message'])
            ->action($this->translate($notifiable, 'View application'), $this->dashboardUrl($content['url']));
    }
}
