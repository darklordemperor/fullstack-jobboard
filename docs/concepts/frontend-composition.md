# Frontend dependencies

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## How does the login button reach Laravel?

The same sign-in action can use a real network client in the app and a substitute in a component test. Composition means choosing those dependencies in one place.

```mermaid
flowchart TD
    A["Login form"] --> B["Zustand login action"]
    B --> C["Use case calls repository"]
    B --> D["Failure returns to guest"]
```

## Follow the implementation

[authDependencies.ts · L9–16](../../frontend/src/features/auth/composition/authDependencies.ts#L9-L16)

```ts
const authRepository = new LaravelAuthRepository();

export const authUseCases = {
  loginUser: new LoginUser(authRepository),
  registerUser: new RegisterUser(authRepository),
  getCurrentUser: new GetCurrentUser(authRepository),
  updateProfile: new UpdateProfile(authRepository),
  logoutUser: new LogoutUser(authRepository, turnOffDeviceNotifications),
```

The feature creates one Laravel adapter and passes it to several independent operations.

[authStore.ts · L51–55](../../frontend/src/features/auth/presentation/store/authStore.ts#L51-L55)

```ts
      set({ status: "loading" });

      try {
        const user = await useCases.loginUser.execute(credentials);
        set({ user, status: "authenticated", isLoggingOut: false });
```

The presentation store calls the injected operation and publishes the returned user. The form does not need to assemble URLs.

## Failure and recovery

A substituted repository can prove loading and success states while missing a broken route. Check the adapter separately when the real browser fails.

## What to check

Trace loginUser from authDependencies to authStore and then compare the adapter URL with backend/routes/api.php. Expect the auth prefix followed by login.

Related · [Backend dependency injection](injection.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Sign-in form feedback](form-errors.md) · Next · [Backend dependency direction](clean-architecture.md)
