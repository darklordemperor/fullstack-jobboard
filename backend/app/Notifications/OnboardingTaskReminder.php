<?php

namespace App\Notifications;

use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Notifications\Notification;

final class OnboardingTaskReminder extends Notification
{
    public function __construct(private readonly int $applicationId, private readonly string $role, private readonly string $task, private readonly string $dueOn) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toDatabase(object $notifiable): array
    {
        $locale = $notifiable instanceof HasLocalePreference ? $notifiable->preferredLocale() : null;

        return [
            'type' => 'onboarding_task_reminder',
            'title' => __('Onboarding task due', [], $locale),
            'message' => __(':task is due on :date.', ['task' => $this->task, 'date' => $this->dueOn], $locale),
            'url' => "/{$this->role}/applications/{$this->applicationId}",
        ];
    }
}
