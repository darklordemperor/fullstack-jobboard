# Conversation read position

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Why does a new reply remain unread after opening an older message?

Each participant has a read position for an application. It identifies the last message covered by that viewer’s acknowledgement.

```mermaid
flowchart TD
    A["Open conversation"] --> B["Validate message in thread"]
    B --> C["Advance viewer position"]
    B --> D["Reject unrelated ID"]
```

## Follow the implementation

[EloquentApplicationMessageRepository.php · L84–89](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentApplicationMessageRepository.php#L84-L89)

```php
        if (! $this->messages($applicationId)->where('id', $throughId)->exists()) {
            return false;
        }

        $reads = $this->reads($applicationId, $viewerId);
        $previous = $reads->value('read_through_id');
```

The repository checks the message belongs to this conversation and reads the viewer’s position.

[EloquentApplicationMessageRepository.php · L90–98](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentApplicationMessageRepository.php#L90-L98)

```php
        if ($previous === null) {
            DB::table('application_message_reads')->insert([
                'job_application_id' => $applicationId,
                'user_id' => $viewerId,
                'read_through_id' => $throughId,
            ]);
        } elseif ((int) $previous < $throughId) {
            $reads->update(['read_through_id' => $throughId]);
        }
```

It creates a first position or moves an existing one forward. An older acknowledgement does not intentionally rewind it.

## Failure and recovery

An unrelated message ID returns false. Reload the thread before acknowledging again. Read position alone cannot prove someone understood the message.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [application participants can send retry-safe messages and track which incoming messages they read](../../backend/tests/Feature/ApplicationMessagesApiTest.php#L8).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=ApplicationMessagesApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Private recruiter tasks](follow-ups.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Duplicate recruiter notes](notes.md) · Next · [Recruiter filter presets](filter-presets.md)
