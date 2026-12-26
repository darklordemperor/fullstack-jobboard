# Server and database diagnostics

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#delivery-and-operations) · Delivery and operations

## How can support tell a slow query from a failed request?

A candidate reports a server error. The monitoring channel records event types that distinguish a failed response from a database warning.

```mermaid
flowchart TD
    A["Observe event"] --> B["Classify signal"]
    B --> C["HTTP server error"]
    B --> D["Slow database warning"]
```

## Follow the implementation

[ProductionMonitor.php · L44–53](../../backend/app/Infrastructure/Monitoring/ProductionMonitor.php#L44-L53)

```php
        $status = $event->response->getStatusCode();
        if ($status < 500) {
            return;
        }
        $exception = $event->response->exception ?? null;
        $this->write('error', 'http.server_error', [
            'status' => $status,
            'method' => $event->request->method(),
            'route' => $event->request->route()?->uri(),
            'exception' => $exception === null ? null : $exception::class,
```

Only 5xx responses reach this error event. The method and route template help narrow the affected operation.

[ProductionMonitor.php · L73–80](../../backend/app/Infrastructure/Monitoring/ProductionMonitor.php#L73-L80)

```php
        $threshold = (float) config('database.slow_query_ms');
        if ($threshold <= 0 || $query->time < $threshold) {
            return;
        }
        $this->write('warning', 'database.slow_query', [
            'connection' => $query->connectionName,
            'milliseconds' => round($query->time, 1),
            'sql' => Str::limit($query->sql, 2000),
```

The slow query threshold uses milliseconds. DB_SLOW_QUERY_MS defaults to 1000 and zero disables this warning.

## Failure and recovery

Compare timestamps and route names in private logs. A slow query near a 500 is a clue, not proof of causation. Avoid sharing raw exception or query logs.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [server errors are recorded without the exception message or request data](../../backend/tests/Feature/ProductionMonitorTest.php#L9).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=ProductionMonitorTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [HTTP routing and Docker DNS](networking.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Scheduled work and retention](scheduler.md) · Next · [Optional Slack alerts](alerts.md)
