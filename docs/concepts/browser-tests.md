# Browser test boundaries

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#verification-and-releases) · Verification and releases

## What does a green hiring journey prove?

Playwright opens the running Next.js interface and exercises Laravel over HTTP. The isolated browser profile has its own database and delivery settings.

```mermaid
flowchart TD
    A["Chromium journey"] --> B["Next and Laravel"]
    B --> C["Verify onboarding"]
    B --> D["Collect trace on failure"]
```

## Follow the implementation

[docker-compose.yml · L122–126](../../docker-compose.yml#L122-L126)

```yaml
      DB_CONNECTION: sqlite
      DB_DATABASE: /e2e/database.sqlite
      DB_SQLITE_BUSY_TIMEOUT: "5000"
      DB_SQLITE_TRANSACTION_MODE: IMMEDIATE
      SESSION_DRIVER: database
```

The API writes a dedicated SQLite file with a five-second busy timeout and immediate transactions. Sessions live in the database.

[docker-compose.yml · L131–135](../../docker-compose.yml#L131-L135)

```yaml
      SANCTUM_STATEFUL_DOMAINS: localhost:3001,frontend-e2e:3000
      CORS_ALLOWED_ORIGINS: http://localhost:3001,http://frontend-e2e:3000
      CACHE_STORE: array
      QUEUE_CONNECTION: sync
      MAIL_MAILER: smtp
```

The profile allows the browser test origins, uses an array cache and executes queue work synchronously.

## Failure and recovery

A passing journey covers the exercised browser and fixtures. It cannot demonstrate production worker timing, Redis availability or external mail routing.

## What to check

Inspect scripts/test-e2e.sh and frontend/e2e/hiring-to-onboarding.spec.ts. In a fresh disposable Compose project with free test ports, run bash scripts/test-e2e.sh from the root. Expect a candidate to reserve a slot and complete a task.

Related · [Coverage and dependency checks](quality-gates.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Testing simultaneous acceptances](concurrent-hiring.md) · Next · [Automated accessibility checks](accessibility.md)
