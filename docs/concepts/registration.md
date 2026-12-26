# Registration

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Can a visitor create an administrator account?

Mali picks jobseeker when she joins. A role determines which actions the server lets her perform. The public form offers a limited choice.

```mermaid
flowchart TD
    A["Registration form"] --> B["Validate role and email"]
    B --> C["Create account and sign in"]
    B --> D["Return field errors"]
```

## Follow the implementation

[RegisterRequest.php · L29–36](../../backend/app/Http/Requests/Api/Auth/RegisterRequest.php#L29-L36)

```php
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::defaults()],
            'locale' => ['sometimes', 'string', Rule::in(['en', 'th'])],
            'role' => ['sometimes', 'string', Rule::in([
                UserRole::Employer->value,
                UserRole::Jobseeker->value,
            ])],
```

Laravel checks email uniqueness, confirmation and the optional language and role before account creation.

[RegisterUser.php · L30–38](../../backend/app/Application/Auth/UseCases/RegisterUser.php#L30-L38)

```php
        $user = $this->users->create(
            new UserName($data->name),
            $email,
            $this->passwordHasher->hash($data->password),
            $data->role,
            $data->locale,
        );

        $this->authSession->login($user->id);
```

The use case hashes the password and starts a session for the new identity. Email verification remains a separate decision.

## Failure and recovery

An existing address fails validation. Return to sign-in or recovery instead of repeatedly submitting the form.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [user can register and log out](../../backend/tests/Feature/AuthEndpointsTest.php#L63).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=AuthEndpointsTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Session cookies and CSRF](session.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Walkthrough index](../concepts.md#guide-index) · Next · [Email verification](verification.md)
