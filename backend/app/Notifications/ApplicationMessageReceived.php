<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;

final class ApplicationMessageReceived extends ApplicationNotification
{
    public function __construct(private readonly int $applicationId, private readonly string $jobTitle, private readonly string $recipientWorkspace, private readonly ?int $workspaceId = null) {}

    public function via(object $notifiable): array
    {
        if ($this->withDelay($notifiable, 'database')) {
            return parent::via($notifiable);
        }

        return array_values(array_diff(parent::via($notifiable), ['database']));
    }

    protected function emailPreference(): string
    {
        return 'email_application_messages';
    }

    public function toArray(object $notifiable): array
    {
        return [
            'type' => 'application_message',
            'title' => $this->translate($notifiable, 'New application message'),
            'message' => $this->translate($notifiable, 'You have a new message about :job.', ['job' => $this->jobTitle]),
            'url' => $this->workspaceId === null
                ? "/{$this->recipientWorkspace}/applications/{$this->applicationId}#application-messages"
                : "/employer/messages/{$this->workspaceId}/{$this->applicationId}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $content = $this->toArray($notifiable);

        return (new MailMessage)->subject($content['title'])->line($content['message'])
            ->action($this->translate($notifiable, 'View application'), $this->dashboardUrl($content['url']));
    }
}
