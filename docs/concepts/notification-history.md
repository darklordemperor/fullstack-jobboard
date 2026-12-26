# Notification history

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#delivery-and-operations) · Delivery and operations

## Why does the unread badge stay high after filtering?

Mali filters her notifications to see interview updates. The badge still describes all unread items for her account.

```mermaid
flowchart TD
    A["Filter notifications"] --> B["Read personal history"]
    B --> C["Display filtered page"]
    B --> D["Count all unread items"]
```

## Follow the implementation

[NotificationController.php · L32–38](<../../backend/app/Http/Controllers/Api/NotificationController.php#L32-L38>)

```php
        $filters = $request->validate(['type' => ['sometimes', 'string', 'max:80', 'alpha_dash:ascii']]);

        $paginator = $history->page($user, $filters['type'] ?? null, $perPage);

        return ApiResponse::success([
            'items' => NotificationResource::collection($paginator->items())->resolve($request),
            'unreadCount' => $user->unreadNotifications()->count(),
```

The controller filters paged history by type but separately counts the user’s full unread relation.

[NotificationController.php · L84–91](<../../backend/app/Http/Controllers/Api/NotificationController.php#L84-L91>)

```php
        $user = $request->user();
        $item = $user->notifications()->where('id', $notification)->first();

        if ($item === null) {
            throw new NotFoundHttpException('Notification not found.');
        }

        $item->markAsRead();
```

Marking a single item read looks it up through the current user. An unrelated ID cannot update another person’s inbox.

## Failure and recovery

A missing item returns 404. Clear the filter to review other unread categories. Reading an in-app notice does not retract an email.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [notification preferences are personal and filtered history keeps the global unread count](../../backend/tests/Feature/NotificationsApiTest.php#L17).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=NotificationsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Server and database diagnostics](monitoring.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Quiet hours](quiet-hours.md) · Next · [Scheduled work and retention](scheduler.md)
