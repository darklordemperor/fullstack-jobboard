# Dashboard access

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Why can the dashboard ask someone to sign in again?

Mali opens a saved employer link. A cookie is only an early hint. The protected layout still needs a current user and the right role.

```mermaid
flowchart TD
    A["Protected URL"] --> B["Check current user and role"]
    B --> C["Show permitted workspace"]
    B --> D["Redirect or offer retry"]
```

## Follow the implementation

[proxy.ts · L11–15](../../frontend/src/proxy.ts#L11-L15)

```ts
  if (isProtectedRoute && !request.cookies.has(SESSION_COOKIE)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }
```

The Next.js proxy redirects from a protected route when the expected cookie is missing.

[DashboardRoleGuard.tsx · L75–85](../../frontend/src/features/auth/presentation/components/DashboardRoleGuard.tsx#L75-L85)

```tsx
  const { user, status, isLoading, loadUser } = useAuth({ autoLoad: true });
  const redirectTarget = resolveUnauthorizedDashboardRedirect(user, pathname);

  useEffect(() => {
    if (redirectTarget !== null) {
      router.replace(redirectTarget);
    } else if (status === "guest") {
      const next = encodeURIComponent(pathname + window.location.search);
      router.replace(`/login?next=${next}`);
    }
  }, [pathname, redirectTarget, router, status]);
```

The client loads the user and replaces the route for an unauthorized role or guest. A guest keeps the requested path and query.

## Failure and recovery

If verification is unavailable the guard offers Try again. API middleware must independently check access even when navigation succeeds.

## What to check

Compare the cookie branch with the unavailable branch below the guard effect. Expect an alert and retry button when the session cannot be checked.

Related · [Language and dates](localization.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Recruiting workspace permissions](workspace.md) · Next · [Accessible loading states](loading.md)
