# Password recovery

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Why does requesting a reset give the same response for different accounts?

A visitor forgets a password. The public response avoids revealing whether a given address belongs to an eligible account.

```mermaid
flowchart TD
    A["Request reset"] --> B["Validate submitted reset"]
    B --> C["Replace password and revoke access"]
    B --> D["Reject expired link"]
```

## Follow the implementation

[AccountSecurityController.php · L19–21](../../backend/app/Http/Controllers/Api/Auth/AccountSecurityController.php#L19-L21)

```php
        $recovery->send($request->validated('email'));

        return ApiResponse::success(null, 'If the account can be recovered, you will receive a reset link.');
```

Recovery is requested before the controller gives a conditional acknowledgement. This response cannot confirm delivery.

[LaravelPasswordRecovery.php · L31–38](../../backend/app/Infrastructure/Auth/LaravelPasswordRecovery.php#L31-L38)

```php
            $result = Password::reset($credentials, function (User $account, #[\SensitiveParameter] string $password): void {
                $account->forceFill(['password' => Hash::make($password), 'remember_token' => Str::random(60)])->save();
                $account->tokens()->delete();

                if (config('session.driver') === 'database') {
                    DB::connection(config('session.connection'))->table(config('session.table'))
                        ->where('user_id', $account->getKey())->delete();
                }
```

A successful reset hashes the replacement password and rotates the remember token. It removes account tokens and clears database sessions for that driver.

## Failure and recovery

An invalid or expired reset returns 422. Request another link and keep it private. Other session drivers need their own invalidation review.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [password recovery has a uniform response and consumes its reset token](../../backend/tests/Feature/AccountSecurityApiTest.php#L88).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=AccountSecurityApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Sign-in form feedback](form-errors.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Two-factor sign-in](two-factor.md) · Next · [Login request limits](request-limits.md)
