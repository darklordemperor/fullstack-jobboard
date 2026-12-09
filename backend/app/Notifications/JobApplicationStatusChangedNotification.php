<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;

class JobApplicationStatusChangedNotification extends ApplicationNotification
{
    public function __construct(
        public readonly string $jobTitle,
        public readonly string $status,
        public readonly ?int $applicationId = null,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $status = $this->translate($notifiable, $this->status);

        return [
            'title' => $this->translate($notifiable, 'Application status updated: :status', ['status' => $status]),
            'message' => $this->translate($notifiable, 'Your application for :job is now :status.', ['job' => $this->jobTitle, 'status' => $status]),
            'type' => 'application_status_changed',
            'url' => $this->applicationPath('jobseeker', $this->applicationId ?? null, '/jobseeker/applications'),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $content = $this->toArray($notifiable);

        return (new MailMessage)
            ->subject($this->translate($notifiable, 'Application update for :job', ['job' => $this->jobTitle]))
            ->greeting($this->translate($notifiable, 'Your application was updated'))
            ->line($content['message'])
            ->action($this->translate($notifiable, 'View application'), $this->dashboardUrl($content['url']));
    }
}
