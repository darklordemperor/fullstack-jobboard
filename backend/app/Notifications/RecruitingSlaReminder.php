<?php

namespace App\Notifications;

use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Notifications\Notification;

final class RecruitingSlaReminder extends Notification
{
    public function __construct(
        private readonly int $application,
        private readonly string $jobTitle,
        private readonly bool $overdue,
        private readonly ?int $workspaceOwner,
        private readonly bool $unassigned = false,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toDatabase(object $notifiable): array
    {
        $locale = $notifiable instanceof HasLocalePreference ? $notifiable->preferredLocale() : null;

        return [
            'type' => $this->overdue ? 'recruiting_sla_overdue' : 'recruiting_sla_due_soon',
            'title' => __($this->unassigned ? 'Application needs a recruiter' : ($this->overdue ? 'Application SLA overdue' : 'Application SLA due within 24 hours'), [], $locale),
            'message' => $this->jobTitle,
            'url' => $this->workspaceOwner === null
                ? "/employer/applications/{$this->application}"
                : "/employer/messages/{$this->workspaceOwner}/{$this->application}?view=application",
        ];
    }
}
