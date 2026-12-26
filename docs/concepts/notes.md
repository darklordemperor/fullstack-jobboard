# Duplicate recruiter notes

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Can a retry create two copies of the same note?

A recruiter saves feedback and loses the response. A client key identifies that submission across retries.

```mermaid
flowchart TD
    A["Retry note"] --> B["Check author and key"]
    B --> C["Reuse matching note"]
    B --> D["Reject changed content"]
```

## Follow the implementation

[RecruiterNotes.tsx · L53–54](../../frontend/src/features/applications/presentation/components/RecruiterNotes.tsx#L53-L54)

```tsx
    const submission = previousSubmission.current?.body === body ? previousSubmission.current : { clientKey: createBrowserUuid(), body };
    previousSubmission.current = submission;
```

The component reuses a key for the same pending text and generates another for a changed body.

[EloquentRecruiterNoteRepository.php · L34–41](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentRecruiterNoteRepository.php#L34-L41)

```php
            $existing = DB::table('recruiter_notes')->where('job_application_id', $applicationId)
                ->where('author_id', $authorId)->where('client_key', $clientKey)->lockForUpdate()->first();
            if ($existing !== null) {
                if ($existing->body !== $body) {
                    throw new DomainException('This note was already saved with different content.');
                }

                return $this->format($existing);
```

The server checks the application, author and key under a lock. Matching text returns the original note.

## Failure and recovery

A reused key with different content causes a conflict. Reopen the notes before starting over. A new key represents a different operation even for identical words.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [repeating a submission key returns the saved note instead of adding another](../../backend/tests/Feature/RecruiterNotesApiTest.php#L57).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruiterNotesApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Recruiter filter presets](filter-presets.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Withdrawing an application](withdrawal.md) · Next · [Conversation read position](messages.md)
