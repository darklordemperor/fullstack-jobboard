# Database test isolation

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#verification-and-releases) · Verification and releases

## How can a developer exercise account closure safely?

A destructive test needs fixtures that cannot affect the developer’s accounts. The normal backend profile uses a process-local database.

```mermaid
flowchart TD
    A["Choose verification profile"] --> B["Check database target"]
    B --> C["Use disposable fixtures"]
    B --> D["Stop on unexpected engine"]
```

## Follow the implementation

[phpunit.xml · L27–31](../../backend/phpunit.xml#L27-L31)

```xml
        <env name="DB_CONNECTION" value="sqlite" force="true"/>
        <env name="DB_DATABASE" value=":memory:" force="true"/>
        <env name="DB_URL" value="" force="true"/>
        <env name="MAIL_MAILER" value="array" force="true"/>
        <env name="QUEUE_CONNECTION" value="sync" force="true"/>
```

The PHPUnit configuration forces SQLite in memory and synchronous queues. It removes an inherited database URL.

[database-check.sh · L3–8](../../backend/tests/database-check.sh#L3-L8)

```bash
case "$DB_CONNECTION:$DB_HOST:$DB_PORT" in
    pgsql:test-postgres:5432|mysql:test-mysql:3306) ;;
    *) echo "Expected an isolated database service" >&2; exit 2 ;;
esac
[ "$APP_ENV" = testing ] && [ "$DB_DATABASE" = board_test ] && [ "$DB_USERNAME" = board_test ] && [ -z "${DB_URL:-}" ] || exit 2
export APP_CONFIG_CACHE="/tmp/database-check-$$.php"
```

The cross-engine check permits only designated host and port pairs, a testing environment and the dedicated database before running migration resets.

## Failure and recovery

Never run the reset path against a shared service. SQLite misses engine-specific locks. The dedicated MySQL concurrency suite exercises actual competing processes.

## What to check

From the root run docker compose --profile test run --rm backend-test. Expect the normal Pest suite on SQLite. Inspect the database-check guard without invoking it on a development service.

Related · [Browser test boundaries](browser-tests.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [OpenAPI compatibility](contracts.md) · Next · [Testing simultaneous acceptances](concurrent-hiring.md)
