<?php

namespace App\Notifications;

use App\Infrastructure\Persistence\Eloquent\DeadlineReminders;
use Illuminate\Notifications\Messages\MailMessage;

final class DeadlineNotification extends ApplicationNotification
{
    public function __construct(public readonly string $event, public readonly string $title, public readonly string $message, public readonly string $url) {}

    protected function emailPreference(): string
    {
        return $this->notificationType() === 'job_offer' ? 'email_offers' : 'email_deadlines';
    }

    private function notificationType(): string
    {
        return match (explode(':', $this->event, 2)[0]) {
            'invitation' => 'talent_invitation',
            'consent' => 'talent_consent',
            'saved' => 'saved_deadline',
            default => 'job_offer',
        };
    }

    public function shouldSend(object $recipient, string $channel): bool
    {
        return parent::shouldSend($recipient, $channel) && ! $recipient->isSuspended()
            && app(DeadlineReminders::class)->current($this->event, $recipient->id);
    }

    public function toArray(object $recipient): array
    {
        return ['title' => $this->translate($recipient, $this->title), 'message' => $this->message,
            'url' => $this->url, 'type' => $this->notificationType()];
    }

    public function toMail(object $recipient): MailMessage
    {
        return (new MailMessage)->subject($this->translate($recipient, $this->title))->line($this->message)
            ->action($this->translate($recipient, 'View details'), $this->dashboardUrl($this->url));
    }
}
