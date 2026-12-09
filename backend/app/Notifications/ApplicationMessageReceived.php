<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

final class ApplicationMessageReceived extends Notification
{
    public function __construct(private readonly int $applicationId, private readonly string $jobTitle, private readonly string $recipientWorkspace, private readonly ?int $workspaceId = null) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'type' => 'application_message',
            'title' => __('New application message'),
            'message' => __('You have a new message about :job.', ['job' => $this->jobTitle]),
            'url' => $this->workspaceId === null
                ? "/{$this->recipientWorkspace}/applications/{$this->applicationId}#application-messages"
                : "/employer/messages/{$this->workspaceId}/{$this->applicationId}",
        ];
    }
}
