<?php

namespace App\Infrastructure\Notifications;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Notifications\Channels\DatabaseChannel;
use Illuminate\Notifications\Notification;

final class IdempotentDatabaseChannel extends DatabaseChannel
{
    public function send($notifiable, Notification $notification): Model
    {
        $payload = $this->buildPayload($notifiable, $notification);

        return $notifiable->routeNotificationFor('database', $notification)
            ->firstOrCreate(['id' => $payload['id']], $payload);
    }
}
