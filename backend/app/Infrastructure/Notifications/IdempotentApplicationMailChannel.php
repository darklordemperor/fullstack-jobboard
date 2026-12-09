<?php

namespace App\Infrastructure\Notifications;

use App\Models\User;
use App\Notifications\ApplicationNotification;
use Illuminate\Notifications\Channels\MailChannel;
use Illuminate\Support\Facades\DB;

final readonly class IdempotentApplicationMailChannel
{
    public function __construct(private MailChannel $mail) {}

    public function send(User $recipient, ApplicationNotification $notification): void
    {
        $recipient->refresh();
        if (! $notification->prefersEmail($recipient) || $recipient->isSuspended()) {
            return;
        }

        DB::transaction(function () use ($recipient, $notification): void {
            $firstDelivery = DB::table('notification_mail_receipts')->insertOrIgnore([
                'notification_id' => $notification->id,
                'user_id' => $recipient->id,
                'sent_at' => now(),
            ]);

            if ($firstDelivery) {
                $this->mail->send($recipient, $notification);
            }
        });
    }
}
