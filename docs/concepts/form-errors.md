# Sign-in form feedback

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Why is the first code prompt shown without a red warning?

Mali’s recruiter enters the right password. The form interprets the server’s field errors so the next step is clear.

```mermaid
flowchart TD
    A["Submit sign-in"] --> B["Code requested"]
    B --> C["Show empty field"]
    B --> D["On repeat show error"]
```

## Follow the implementation

[LoginForm.tsx · L69–75](../../frontend/src/features/auth/presentation/components/LoginForm.tsx#L69-L75)

```tsx
      if (validationErrors.twoFactorCode) {
        // The first answer only asks for a code, so it is not shown as an error.
        setNeedsCode(true);
        setValue("twoFactorCode", "");
        if (needsCode) setError("twoFactorCode", { message: validationErrors.twoFactorCode[0] });
        return;
      }
```

The first challenge reveals and clears the field. A subsequent failure attaches the server message.

[authStore.ts · L50–59](../../frontend/src/features/auth/presentation/store/authStore.ts#L50-L59)

```ts
    login: async (credentials) => {
      set({ status: "loading" });

      try {
        const user = await useCases.loginUser.execute(credentials);
        set({ user, status: "authenticated", isLoggingOut: false });
        return user;
      } catch (error) {
        set({ user: null, status: "guest" });
        throw error;
```

The Zustand store keeps the shared session in a guest state on failure even while the local form retains its challenge state.

## Failure and recovery

A rejected login must leave protected information hidden. Clearing the field avoids silently submitting an old code.

## What to check

Inspect the catch block in LoginForm and the login action in authStore. Follow two consecutive twoFactorCode errors. Only the second should call setError.

Related · [Backend dependency direction](clean-architecture.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Login request limits](request-limits.md) · Next · [Frontend dependencies](frontend-composition.md)
