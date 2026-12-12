<?php

namespace App\Notifications;

use App\Domain\JobListings\Entities\SavedJobSearch;
use App\Infrastructure\Notifications\IdempotentApplicationMailChannel;
use App\Support\SavedJobSearchUrl;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\DB;

final class SavedJobSearchDigest extends ApplicationNotification
{
    /** @param list<string> $titles */
    public function __construct(private readonly SavedJobSearch $search, string $id, private readonly int $count, private readonly array $titles)
    {
        $this->id = $id;
    }

    public function via(object $notifiable): array
    {
        if ($this->withDelay($notifiable, 'database')) {
            return parent::via($notifiable);
        }

        return [IdempotentApplicationMailChannel::class];
    }

    public function shouldSend(object $recipient, string $channel): bool
    {
        $delivery = DB::table('saved_job_searches')
            ->where('user_id', $recipient->id)->where('id', $this->search->id)
            ->whereNotNull('digest_enabled_at')->first(['delivery']);

        return ! $recipient->isSuspended() && $delivery !== null
            && in_array(json_decode($delivery->delivery ?? '{}', true, flags: JSON_THROW_ON_ERROR)['channel'] ?? 'in_app', [$channel === 'database' ? 'in_app' : 'email', 'both'], true);
    }

    public function prefersEmail(object $recipient): bool
    {
        return in_array($this->search->delivery['channel'] ?? 'in_app', ['email', 'both'], true);
    }

    public function prefersInApp(object $recipient): bool
    {
        return ($this->search->delivery['channel'] ?? 'in_app') !== 'email';
    }

    public function toMail(object $notifiable): MailMessage
    {
        $content = $this->toDatabase($notifiable);

        return (new MailMessage)->subject($content['title'])->line($content['message'])
            ->action($this->translate($notifiable, 'View details'), $this->dashboardUrl($content['url']));
    }

    /** @return array<string, string> */
    public function toDatabase(object $notifiable): array
    {
        $locale = $notifiable instanceof HasLocalePreference ? $notifiable->preferredLocale() : null;
        $key = $this->count === 1 ? '1 new job for :search' : ':count new jobs for :search';

        return [
            'type' => 'saved_job_search_digest',
            'title' => __($key, ['count' => $this->count, 'search' => $this->search->name], $locale),
            'message' => implode(' · ', $this->titles),
            'url' => SavedJobSearchUrl::for($this->search),
        ];
    }
}
