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
        $recipient = User::query()->findOrFail($search->userId);
        $notice = new SavedJobSearchDigest($search, $notificationId, $count, $titles);
        if ($notice->withDelay($recipient, 'database')) {
            $recipient->notify($notice);

            return;
        }
        if ($notice->prefersInApp($recipient)) {
            $this->database->send($recipient, $notice);
        }
        if ($notice->prefersEmail($recipient)) {
            $recipient->notify($notice);
        }
    }
}
