# OpenAPI compatibility

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#verification-and-releases) · Verification and releases

## How does a new API field reach the browser?

A developer changes the job search contract. The OpenAPI document describes the versioned HTTP operations and supplies types for the frontend.

```mermaid
flowchart TD
    A["Change API"] --> B["Check specification against routes"]
    B --> C["Generate frontend types"]
    B --> D["Fail missing operation"]
```

## Follow the implementation

[OpenApiContractTest.php · L48–57](../../backend/tests/Feature/OpenApiContractTest.php#L48-L57)

```php
    collect(RouteFacade::getRoutes()->getRoutes())
        ->filter(fn (Route $route): bool => str_starts_with($route->uri(), 'api/v1'))
        ->each(function (Route $route) use ($document, &$operationIds): void {
            $path = substr($route->uri(), strlen('api/v1')) ?: '/';

            foreach (array_diff($route->methods(), ['HEAD']) as $method) {
                $operation = $document['paths'][$path][strtolower($method)] ?? null;

                expect($operation)
                    ->not->toBeNull("{$method} {$route->uri()} is missing from the OpenAPI document.");
```

The Pest test walks Laravel API routes, removes the shared prefix and looks up each method except HEAD. Missing operations fail the check.

[ci.yml · L146–150](../../.github/workflows/ci.yml#L146-L150)

```yaml
      - name: Verify generated API types are current
        run: |
          npm run generate:api-types
          git diff --exit-code -- src/infrastructure/http/generated/openapi.ts
          test -z "$(git status --porcelain --untracked-files=all -- src/infrastructure/http/generated/openapi.ts)"
```

CI runs the generator and checks tracked and untracked changes in the generated file. Existing adapters still need to use the types correctly.

## Failure and recovery

A matching type file cannot prove a particular response has the right business meaning. Review the resource and feature tests alongside the schema.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [the OpenAPI document is valid JSON and covers every API route](../../backend/tests/Feature/OpenApiContractTest.php#L33).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=OpenApiContractTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Testing simultaneous acceptances](concurrent-hiring.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Nginx and PHP](web-entry.md) · Next · [Database test isolation](isolated-tests.md)
