# Login request limits

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Why does the same address hit a limit on one network?

An employer retries a mistyped password. Throttling puts a time budget on repeated requests and protects shared capacity.

```mermaid
flowchart TD
    A["Login request"] --> B["Check email and IP budget"]
    B --> C["Continue to controller"]
    B --> D["HTTP 429"]
```

## Follow the implementation

[api.php · L109–112](../../backend/routes/api.php#L109-L112)

```php
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])
        ->middleware('throttle:login');
    Route::post('/register', [RegisteredUserController::class, 'store'])
        ->middleware('throttle:register');
```

Login and registration each select a named limiter before their controllers run.

[AppServiceProvider.php · L188–192](../../backend/app/Providers/AppServiceProvider.php#L188-L192)

```php
        RateLimiter::for('login', function (Request $request) {
            $email = (string) $request->input('email');

            return Limit::perMinute(5)->by($email.'|'.$request->ip());
        });
```

Login groups requests by email and IP with five attempts per minute. Registration uses an IP budget separately.

## Failure and recovery

Wait on HTTP 429. Changing networks changes the login key. This rule alone cannot enforce an account-wide lock across networks.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [login requests are rate limited after 5 attempts](../../backend/tests/Feature/AuthEndpointsTest.php#L129).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=AuthEndpointsTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Frontend dependencies](frontend-composition.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Password recovery](recovery.md) · Next · [Sign-in form feedback](form-errors.md)
