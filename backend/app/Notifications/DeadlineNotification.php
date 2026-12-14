<?php

namespace App\Notifications;

use App\Infrastructure\Persistence\Eloquent\DeadlineReminders;
use Illuminate\Notifications\Messages\MailMessage;

final class DeadlineNotification extends ApplicationNotification
{
    public function __construct(public readonly string $event, public readonly string $title, public readonly string $message, public readonly string $url) {}

    protected function emailPreference(): string
    {
        return (str_starts_with($this->event, 'consent:') || str_starts_with($this->event, 'saved:')) ? 'email_deadlines' : 'email_offers';
    }

    public function shouldSend(object $recipient, string $channel): bool
    {
        return parent::shouldSend($recipient, $channel) && ! $recipient->isSuspended()
            && app(DeadlineReminders::class)->current($this->event, $recipient->id);
    }

    public function toArray(object $recipient): array
    {
        $type = $this->emailPreference() === 'email_deadlines' ? 'saved_deadline' : 'job_offer';

        return ['title' => $this->translate($recipient, $this->title), 'message' => $this->message,
            'url' => $this->url, 'type' => str_starts_with($this->event, 'consent:') ? 'talent_consent' : $type];
    }

    public function toMail(object $recipient): MailMessage
    {
        return (new MailMessage)->subject($this->translate($recipient, $this->title))->line($this->message)
            ->action($this->translate($recipient, 'View details'), $this->dashboardUrl($this->url));
    }
}
