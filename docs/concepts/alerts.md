# Optional Slack alerts

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#delivery-and-operations) · Delivery and operations

## Will a failed webhook block a hiring decision indefinitely?

Operators can add Slack to the monitoring stack. Delivery depends on local channel configuration, a private webhook and the minimum log level.

```mermaid
flowchart TD
    A["Monitoring record"] --> B["Configured webhook"]
    B --> C["HTTP 200"]
    B --> D["Log failure locally"]
```

## Follow the implementation

[SlackAlertHandler.php · L16](../../backend/app/Infrastructure/Monitoring/SlackAlertHandler.php#L16)

```php
    private const int TIMEOUT_SECONDS = 3;
```

The handler limits an attempt to three seconds.

[SlackAlertHandler.php · L26–34](../../backend/app/Infrastructure/Monitoring/SlackAlertHandler.php#L26-L34)

```php
            CURLOPT_TIMEOUT => self::TIMEOUT_SECONDS,
        ]);
        curl_exec($request);
        $status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);

        if ($status !== 200) {
            // The webhook address is a secret, so only the reason is written.
            error_log('Slack alert not delivered: '.($status === 0 ? curl_strerror(curl_errno($request)) : 'HTTP '.$status));
        }
```

The request uses that timeout and logs a local failure reason when the response is not HTTP 200. No webhook URL is printed here.

## Failure and recovery

A delivery failure can leave only local evidence. Inspect the container log privately. The repository test uses a stand-in and does not establish delivery to a real workspace.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [an unavailable slack neither breaks nor stalls the response and leaves a note](../../backend/tests/Feature/AlertDeliveryTest.php#L70).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=AlertDeliveryTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Nginx and PHP](web-entry.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Server and database diagnostics](monitoring.md) · Next · [HTTP routing and Docker DNS](networking.md)
