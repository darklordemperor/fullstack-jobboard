<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;

class InterviewStatusChangedNotification extends ApplicationNotification
{
    protected function emailPreference(): string
    {
        return 'email_interviews';
    }

    public function __construct(
        public readonly string $jobTitle,
        public readonly string $participantName,
        public readonly string $status,
        public readonly ?string $reason = null,
        public readonly ?int $applicationId = null,
    ) {}

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        $role = $notifiable->role ?? null;
        $workspace = $role === 'employer' ? 'employer' : 'jobseeker';
        $status = $this->translate($notifiable, $this->status);

        return [
            'title' => $this->translate($notifiable, 'Interview :status', ['status' => $status]),
            'message' => trim($this->translate($notifiable, 'The interview with :participant for :job is now :status.', [
                'participant' => $this->participantName, 'job' => $this->jobTitle, 'status' => $status,
            ]).' '.$this->reasonText($notifiable)),
            'type' => 'interview_status_changed',
            'url' => $this->applicationPath($workspace, $this->applicationId ?? null, "/{$workspace}/interviews"),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $content = $this->toArray($notifiable);
        $status = $this->translate($notifiable, $this->status);
        $mail = (new MailMessage)
            ->subject($this->translate($notifiable, ':title for :job', ['title' => $content['title'], 'job' => $this->jobTitle]))
            ->greeting($this->translate($notifiable, 'Interview update'))
            ->line($this->translate($notifiable, 'The interview for :job is now :status.', ['job' => $this->jobTitle, 'status' => $status]))
            ->line($this->translate($notifiable, 'Participant: :participant', ['participant' => $this->participantName]));

        if (($this->reason ?? null) !== null) {
            $mail->line($this->reasonText($notifiable));
        }

        return $mail->action($this->translate($notifiable, 'View application'), $this->dashboardUrl($content['url']));
    }

    private function reasonText(object $notifiable): string
    {
        return $this->reason === null ? '' : $this->translate($notifiable, $this->reason);
    }
}
