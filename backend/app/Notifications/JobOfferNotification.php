<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;

final class JobOfferNotification extends ApplicationNotification
{
    protected function emailPreference(): string
    {
        return 'email_offers';
    }

    public function __construct(
        public readonly string $title,
        public readonly string $message,
        public readonly string $url,
        public readonly array $parameters = [],
    ) {}

    /** @return array{title: string, message: string, type: string, url: string} */
    public function toArray(object $notifiable): array
    {
        $parameters = $this->parameters ?? [];
        if (isset($parameters['status'])) {
            $parameters['status'] = $this->translate($notifiable, $parameters['status']);
        }

        return [
            'title' => $this->translate($notifiable, $this->title, $parameters),
            'message' => $this->translate($notifiable, $this->message, $parameters),
            'type' => 'job_offer',
            'url' => $this->url,
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $content = $this->toArray($notifiable);

        return (new MailMessage)->subject($content['title'])->line($content['message'])
            ->action($this->translate($notifiable, 'View application'), $this->dashboardUrl($this->url));
    }
}
