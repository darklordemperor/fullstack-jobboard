# Search timing and stale responses

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Can a slow search replace newer results?

Mali types “design” and quickly adds “systems” in the jobseeker dashboard. Debouncing waits briefly for typing to settle. A separate check handles requests already in flight.

```mermaid
sequenceDiagram
    participant M as Mali
    participant UI as Browse page
    participant API as Job search
    M->>UI: Type design
    UI->>API: Search after 300 ms
    M->>UI: Add systems
    UI->>UI: Retire the first effect
    UI->>API: Search after 300 ms
    API-->>UI: New matches
    UI->>UI: Display current result
    API-->>UI: Late first response
    UI->>UI: Ignore retired result
```

## Follow the implementation

[page.tsx · L124–137](<../../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx#L124-L137>)

```tsx
        if (isCurrentRequest) {
          setResult(response);
        }
      } catch {
        if (isCurrentRequest) {
          setError(
            "We could not load job listings. Please try again.",
          );
        }
      } finally {
        if (isCurrentRequest) {
          setIsLoading(false);
        }
      }
```

The effect updates results, errors and the loading flag only for the current request. Otherwise an older failure could hide a successful page.

[page.tsx · L138–143](<../../frontend/src/app/(dashboard)/jobseeker/browse/page.tsx#L138-L143>)

```tsx
    }, keyword.trim() ? 300 : 0);

    return () => {
      isCurrentRequest = false;
      window.clearTimeout(timeout);
    };
```

A nonblank keyword adds 300 milliseconds. An empty keyword schedules the work immediately. React calls the cleanup when dependencies change or the page unmounts.

## Failure and recovery

Cleanup stops a pending timer. An HTTP request already sent may still use server resources. A current failure displays a retry message. The server-rendered public catalog has its own path.

## What to check

On a local demo visit `/jobseeker/browse`. Use browser network throttling, enter one keyword, wait longer than 300 milliseconds and change the keyword. Expect the latest request to determine the visible results. Inspect request timings before claiming that the earlier response arrived last.

Related · [Draft autosave](drafts.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Filtered search and pages](search.md) · Next · [Server-rendered job pages](public-rendering.md)
