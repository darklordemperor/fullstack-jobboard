# Email verification

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Why can Mali save a draft before she can submit?

Mali has signed in, but some writes require proof of access to her email. A signed link lets Laravel check that the verification request is intact.

```mermaid
flowchart TD
    A["Signed email link"] --> B["Check signature and identity"]
    B --> C["Unlock verified actions"]
    B --> D["Request new link"]
```

## Follow the implementation

[api.php · L117–121](../../backend/routes/api.php#L117-L121)

```php
    Route::post('/verify-email/{id}/{hash}', [AccountSecurityController::class, 'verify'])
        ->name('auth.email.verify')
        ->whereNumber('id')
        ->where('hash', '[a-f0-9]{64}')
        ->middleware(['throttle:12,1', 'signed:relative']);
```

The verification route restricts the ID and hash, checks a relative signature and applies a twelve-per-minute throttle.

[api.php · L171–175](../../backend/routes/api.php#L171-L175)

```php
Route::post('/job-listings/{jobListing}/applications', [JobApplicationController::class, 'store'])
    ->middleware(['auth:sanctum', EnsureEmailIsVerified::class])
    ->whereNumber('jobListing');
Route::prefix('job-listings/{jobListing}/application-draft')->middleware('auth:sanctum')->group(function (): void {
    Route::get('/', [JobApplicationDraftController::class, 'showDraft'])->whereNumber('jobListing');
```

Final submission requires a verified email as well as a session. The adjacent draft route group requires authentication.

## Failure and recovery

An expired link can fail with 403. Request a fresh link and check the account status before resubmitting. Never share verification URLs.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [registration sends a verification link and a confirmed seeker can apply](../../backend/tests/Feature/AccountSecurityApiTest.php#L19).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=AccountSecurityApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Two-factor sign-in](two-factor.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Registration](registration.md) · Next · [Session cookies and CSRF](session.md)
