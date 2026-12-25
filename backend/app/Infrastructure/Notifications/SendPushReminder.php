<?php

namespace App\Infrastructure\Notifications;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Http\Client\ConnectionException;

final class SendPushReminder implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(private readonly int $subscription) {}

    public function handle(PushReminders $reminders): void
    {
        try {
            $done = $reminders->deliver($this->subscription);
        } catch (ConnectionException) {
            $done = false;
        }
        // The notification is already in the app, so a reminder that never arrives is not an error.
        if (! $done && $this->attempts() < $this->tries) {
            $this->release(60);
        }
    }
}
