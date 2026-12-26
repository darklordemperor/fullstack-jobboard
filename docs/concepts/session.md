# Session cookies and CSRF

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Why does sign-in start with a GET?

Mali submits her password. The browser first needs a cookie for cross-site request forgery protection so Laravel can check that the write came through the intended browser flow.

```mermaid
flowchart TD
    A["Fetch CSRF cookie"] --> B["POST login"]
    B --> C["Rotate session"]
    B --> D["Reject credentials"]
```

## Follow the implementation

[LaravelAuthRepository.ts · L24–31](../../frontend/src/features/auth/infrastructure/http/LaravelAuthRepository.ts#L24-L31)

```ts
  async login(credentials: LoginCredentials): Promise<User> {
    return this.execute(async () => {
      await this.getCsrfCookie();
      const payload: LoginRequest = credentials;
      const response = await apiClient.post<LaravelUserEnvelope>(
        "/api/v1/auth/login",
        payload,
      );
```

The adapter waits for the CSRF cookie before posting credentials to the versioned route.

[LaravelAuthSession.php · L15–16](../../backend/app/Infrastructure/Auth/LaravelAuthSession.php#L15-L16)

```php
        Auth::guard('web')->loginUsingId($userId);
        $this->request->session()->regenerate();
```

After authentication the web guard signs in by ID and rotates the session identifier. Axios sends credentials and XSRF headers through the same origin.

## Failure and recovery

A stale cookie can interrupt a write. Refresh the session and check saved state before repeating it. An API feature test alone cannot establish browser cookie policy.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [user can log in with sanctum session credentials](../../backend/tests/Feature/AuthEndpointsTest.php#L12).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=AuthEndpointsTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Password recovery](recovery.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Email verification](verification.md) · Next · [Two-factor sign-in](two-factor.md)
