# Backend dependency injection

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Where is the database implementation chosen?

An application reviewer asks for a record by ID. Laravel supplies a concrete implementation for the interface the operation requests.

```mermaid
flowchart TD
    A["Resolve controller"] --> B["Container follows binding"]
    B --> C["Eloquent repository"]
    B --> D["Resolution fails if binding absent"]
```

## Follow the implementation

[JobApplicationRepository.php · L59](../../backend/app/Domain/JobApplications/Repositories/JobApplicationRepository.php#L59)

```php
    public function findById(int $id): ?JobApplication;
```

The domain permits a missing application. Callers must handle that outcome even if a route parameter was valid.

[AppServiceProvider.php · L128–131](../../backend/app/Providers/AppServiceProvider.php#L128-L131)

```php
        $this->app->bind(ClockInterface::class, SystemClock::class);
        $this->app->bind(UserRepository::class, EloquentUserRepository::class);
        $this->app->bind(JobApplicationRepository::class, EloquentJobApplicationRepository::class);
        $this->app->bind(JobApplicationDraftRepository::class, EloquentJobApplicationDraftRepository::class);
```

The service provider connects the contract to Eloquent and also supplies a system clock. Tests can substitute controlled dependencies.

## Failure and recovery

A missing binding can stop controller construction. Dependency rules catch unwanted imports, while a request test exercises the actual wiring.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [jobseeker can apply once to a published job](../../backend/tests/Feature/JobApplicationsApiTest.php#L22).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobApplicationsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Dashboard access](route-guards.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Backend dependency direction](clean-architecture.md) · Next · [Recruiting workspace permissions](workspace.md)
