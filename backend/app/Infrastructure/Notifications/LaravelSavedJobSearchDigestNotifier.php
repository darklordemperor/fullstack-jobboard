<?php

namespace App\Infrastructure\Notifications;

use App\Application\JobListings\Contracts\SavedJobSearchDigestNotifier;
use App\Domain\JobListings\Entities\SavedJobSearch;
use App\Models\User;
use App\Notifications\SavedJobSearchDigest;
use Illuminate\Notifications\Channels\DatabaseChannel;

final readonly class LaravelSavedJobSearchDigestNotifier implements SavedJobSearchDigestNotifier
{
    public function __construct(private DatabaseChannel $database) {}

    public function notify(SavedJobSearch $search, string $notificationId, int $count, array $titles): void
    {
        $this->database->send(
            User::query()->findOrFail($search->userId),
            new SavedJobSearchDigest($search, $notificationId, $count, $titles),
        );
    }
}
