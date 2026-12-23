<?php

namespace App\Notifications;

use App\Infrastructure\Notifications\IdempotentApplicationMailChannel;
use App\Infrastructure\Notifications\QuietHours;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Notifications\Notification;

abstract class ApplicationNotification extends Notification implements ShouldQueueAfterCommit
{
    use Queueable;

    public function withDelay(object $user, string $channel): ?CarbonImmutable
    {
        return QuietHours::resume($user, $this instanceof DeadlineNotification || $this instanceof JobOfferNotification);
    }

    public function middleware(object $user, string $channel): array
    {
        $until = $this->withDelay($user, $channel);

        return $until ? [QuietHours::record($user, $this, $channel, $until)] : [];
    }

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        $channels = [];
        if ($this->prefersEmail($notifiable)) {
            $channels[] = $this->emailPreference() === 'email_application_updates' ? 'mail' : IdempotentApplicationMailChannel::class;
        }

        if ($this->prefersInApp($notifiable)) {
            $channels[] = 'database';
        }

        return $channels;
    }

    public function prefersEmail(object $recipient): bool
    {
        $preference = $this->emailPreference();

        return (bool) ($recipient->{$preference} ?? ($preference === 'email_application_updates'));
    }

    public function prefersInApp(object $recipient): bool
    {
        $preference = str_replace('email_', 'in_app_', $this->emailPreference());

        return (bool) ($recipient->{$preference} ?? true);
    }

    public function shouldSend(object $recipient, string $channel): bool
    {
        if ($recipient instanceof User && $recipient->isSuspended()) {
            return false;
        }

        return $channel === 'database' ? $this->prefersInApp($recipient) : $this->prefersEmail($recipient);
    }

    protected function emailPreference(): string
    {
        return 'email_application_updates';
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
