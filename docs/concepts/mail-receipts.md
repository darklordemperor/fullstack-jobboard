# Mail delivery receipts

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#delivery-and-operations) · Delivery and operations

## Can a retry send a second email?

Some application notices use a dedicated mail channel. A receipt identifies one notification and recipient across attempts.

```mermaid
flowchart TD
    A["Custom mail channel"] --> B["Try receipt insert"]
    B --> C["Send on first insert"]
    B --> D["Skip existing receipt"]
```

## Follow the implementation

[ApplicationNotification.php · L31–40](../../backend/app/Notifications/ApplicationNotification.php#L31-L40)

```php
    public function via(object $notifiable): array
    {
        $channels = [];
        if ($this->prefersEmail($notifiable)) {
            $channels[] = $this->emailPreference() === 'email_application_updates' ? 'mail' : IdempotentApplicationMailChannel::class;
        }

        if ($this->prefersInApp($notifiable)) {
            $channels[] = 'database';
        }
```

The channel list depends on preferences. Standard application-update mail uses the ordinary mail channel. The receipt logic applies to the custom path.

[IdempotentApplicationMailChannel.php · L21–31](../../backend/app/Infrastructure/Notifications/IdempotentApplicationMailChannel.php#L21-L31)

```php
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
```

The custom channel attempts a receipt insert inside a transaction and sends only on the first successful insert.

## Failure and recovery

An SMTP server could accept a message before the database commits. A rollback then retry could deliver it again. This is a potential failure window, not an observed duplicate.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [interview and offer mail respects current preferences and skips a previously delivered notification](../../backend/tests/Feature/ApplicationNotificationDeliveryTest.php#L94).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=ApplicationNotificationDeliveryTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Notification history](notification-history.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Queued notifications](queue.md) · Next · [Quiet hours](quiet-hours.md)
