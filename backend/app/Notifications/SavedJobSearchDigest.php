<?php

namespace App\Notifications;

use App\Domain\JobListings\Entities\SavedJobSearch;
use App\Support\SavedJobSearchUrl;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Notifications\Notification;

final class SavedJobSearchDigest extends Notification
{
    /** @param list<string> $titles */
    public function __construct(private readonly SavedJobSearch $search, string $id, private readonly int $count, private readonly array $titles)
    {
        $this->id = $id;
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
