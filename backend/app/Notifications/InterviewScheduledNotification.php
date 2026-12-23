<?php

namespace App\Notifications;

use DateTimeImmutable;
use Illuminate\Notifications\Messages\MailMessage;

class InterviewScheduledNotification extends ApplicationNotification
{
    protected function emailPreference(): string
    {
        return 'email_interviews';
    }

    public function __construct(
        public readonly string $jobTitle,
        public readonly DateTimeImmutable $scheduledAt,
        public readonly string $timezone,
        public readonly string $location,
        public readonly bool $rescheduled = false,
        public readonly ?int $applicationId = null,
    ) {}

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        $time = $this->scheduledAt->setTimezone(new \DateTimeZone($this->timezone))->format('M j, Y g:i A T');

        return [
            'title' => $this->translate($notifiable, $this->rescheduled ? 'Interview rescheduled' : 'Interview invitation'),
            'message' => $this->translate($notifiable, 'An interview for :job was scheduled for :time.', ['job' => $this->jobTitle, 'time' => $time]),
            'type' => 'interview_scheduled',
            'url' => $this->applicationPath('jobseeker', $this->applicationId ?? null, '/jobseeker/interviews'),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $localTime = $this->scheduledAt
            ->setTimezone(new \DateTimeZone($this->timezone))
            ->format('M j, Y g:i A T');

        $content = $this->toArray($notifiable);

        return (new MailMessage)
            ->subject($this->translate($notifiable, ':title for :job', ['title' => $content['title'], 'job' => $this->jobTitle]))
            ->greeting($this->translate($notifiable, $this->rescheduled ? 'Your interview was rescheduled' : 'You have an interview invitation'))
            ->line($this->translate($notifiable, 'Role: :job', ['job' => $this->jobTitle]))
            ->line($this->translate($notifiable, 'Time: :time', ['time' => $localTime]))
            ->line($this->translate($notifiable, 'Location: :location', ['location' => $this->location]))
            ->action($this->translate($notifiable, 'View application'), $this->dashboardUrl($content['url']));
    }
}
