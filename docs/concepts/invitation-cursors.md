# Invitation pagination

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#administration-and-data) · Administration and data

## Can a recruiter reuse a page link after switching teams?

An invitation cursor records where a result page ended. The same position only makes sense for the same viewer and search.

```mermaid
flowchart TD
    A["Request next page"] --> B["Validate cursor scope"]
    B --> C["Seek after prior row"]
    B --> D["Restart changed search"]
```

## Follow the implementation

[InvitationCursor.php · L14–19](../../backend/app/Infrastructure/Persistence/Eloquent/InvitationCursor.php#L14-L19)

```php
    /** @param array{string, int, int} $account Request path, signed-in user and workspace owner. */
    public function __construct(array $account, array $filters)
    {
        unset($filters['page'],$filters['cursor']);
        ksort($filters);
        $this->scope = hash('sha256', json_encode([...$account, $filters], JSON_THROW_ON_ERROR));
```

The scope includes the request path, viewer, owner and sorted filters. The page and cursor themselves are excluded from the filter set.

[InvitationCursor.php · L29–36](../../backend/app/Infrastructure/Persistence/Eloquent/InvitationCursor.php#L29-L36)

```php
        try {
            $entry = json_decode(Crypt::decryptString($token), true);
        } catch (DecryptException) {
            $entry = null;
        }
        if (! is_array($entry) || count($entry) !== 5 || ($entry[0] ?? null) !== $this->scope || ($entry[1] ?? null) !== $page) {
            throw ValidationException::withMessages(['cursor' => 'Invalid invitation cursor.']);
        }
```

The repository decrypts the position and checks its shape, scope and expected page before seeking past it.

## Failure and recovery

An invalid position is a validation error. Start again at page one after switching filters. Cursor paging does not freeze live invitation changes.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [seeks through ties and null timestamps and refuses a changed scope](../../backend/tests/Feature/InvitationCursorTest.php#L8).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=InvitationCursorTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Concurrent cache misses](cache-rebuild.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Bounded list queries](eager-loading.md) · Next · [Invitation totals in Redis](invitation-cache.md)
