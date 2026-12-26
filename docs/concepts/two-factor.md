# Two-factor sign-in

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Why does a valid password sometimes lead to another field?

An employer with two-factor sign-in enabled must prove access to an authenticator or a spare recovery code. Admins can enroll too. Jobseekers cannot manage this setting.

```mermaid
flowchart TD
    A["Verified password"] --> B["Enrolled account checks code"]
    B --> C["Consume valid code"]
    B --> D["Prompt or reject reuse"]
```

## Follow the implementation

[LoginUser.php · L37–43](../../backend/app/Application/Auth/UseCases/LoginUser.php#L37-L43)

```php
        if ($this->twoFactor->isEnabled($user->id)) {
            if ($data->twoFactorCode === null) {
                throw TwoFactorCodeRejected::missing();
            }
            if (! $this->twoFactor->verify($user->id, $data->twoFactorCode)) {
                throw TwoFactorCodeRejected::invalid();
            }
```

The check runs after the password and suspension checks and before the session starts.

[TwoFactorAuthentication.php · L123–130](../../backend/app/Infrastructure/Auth/TwoFactorAuthentication.php#L123-L130)

```php
        if (preg_match('/^\d{6}$/', $code) === 1) {
            $step = TimeBasedCode::matchingStep($credential->secret, $code, now()->getTimestamp());
            if ($step === null || $step <= ($credential->last_used_step ?? 0)) {
                return false;
            }
            $credential->last_used_step = $step;

            return true;
```

The server remembers the accepted time step. A second request using that step cannot sign in again. Recovery codes follow a separate one-use path.

## Failure and recovery

Repeated failures temporarily block attempts. Wait for a fresh code or use an unused recovery code. Losing both requires operator assistance.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [the password alone no longer signs in, and each code works once](../../backend/tests/Feature/TwoFactorSignInTest.php#L77).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=TwoFactorSignInTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Login request limits](request-limits.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Session cookies and CSRF](session.md) · Next · [Password recovery](recovery.md)
