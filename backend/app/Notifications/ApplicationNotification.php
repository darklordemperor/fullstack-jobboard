<?php

namespace App\Notifications;

use App\Infrastructure\Notifications\IdempotentApplicationMailChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Notifications\Notification;

abstract class ApplicationNotification extends Notification implements ShouldQueueAfterCommit
{
    use Queueable;

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        if ($this->emailPreference() === null) {
            return ['mail', 'database'];
        }

        return $this->prefersEmail($notifiable) ? [IdempotentApplicationMailChannel::class, 'database'] : ['database'];
    }

    public function prefersEmail(object $recipient): bool
    {
        $preference = $this->emailPreference();

        return $preference === null || (bool) ($recipient->{$preference} ?? false);
    }

    protected function emailPreference(): ?string
    {
        return null;
    }

    protected function translate(object $recipient, string $message, array $parameters = []): string
    {
        $locale = $recipient instanceof HasLocalePreference ? $recipient->preferredLocale() : null;

        return __($message, $parameters, $locale);
    }

    /** @return list<int> */
    public function backoff(): array
    {
        return [15, 60];
    }

    protected function applicationPath(string $workspace, ?int $applicationId, string $fallback): string
    {
        return $applicationId === null ? $fallback : "/{$workspace}/applications/{$applicationId}";
    }

    protected function dashboardUrl(string $path): string
    {
        return rtrim(config('app.frontend_url'), '/').$path;
    }
}
